import React, { useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Layers,
  Loader2,
  LogIn,
  LogOut,
  RotateCcw,
  Route,
  Save,
  Settings2,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { APP_NAME } from '../data/brand';
import { ZONE_BY_ID } from '../data/exercises';
import { FIXED_WEEK_SESSIONS } from '../data/zoneTemplates';
import { getStandaloneBrowserUrl } from '../firebase';
import { useProgramStore } from '../store/useProgramStore';
import type { MainTab, StartPattern } from '../types/program';
import { exportProgramAsCSV, exportProgramAsJSON } from '../utils/exportUtils';

interface HeaderProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
}

const NAV_ITEMS: {
  id: MainTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'program', label: 'Programme (16 sem.)', shortLabel: 'Programme', icon: Calendar },
  { id: 'templates', label: 'Modèles de séances', shortLabel: 'Modèles', icon: SlidersHorizontal },
  { id: 'database', label: 'Base & Critères', shortLabel: 'Base & Critères', icon: BookOpen },
  { id: 'chronorpe', label: 'ChronoRPE (Vélo & Course)', shortLabel: 'ChronoRPE', icon: Activity },
  { id: 'hybrid', label: 'Course × Vélo', shortLabel: 'Course × Vélo', icon: Route },
];

export const Header: React.FC<HeaderProps> = ({ activeTab, onSelectTab }) => {
  const {
    state,
    allExercises,
    allCategories,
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
    updateSettings,
    importJSONString,
    resetAllProgramData,
    showToast,
  } = useProgramStore();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = importJSONString(content);
      if (!result.ok) {
        showToast(result.error ?? 'Erreur d’import JSON.', 'warn');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const fixedWeek = FIXED_WEEK_SESSIONS[state.programZone];

  const savedTimeStr = lastSavedAt
    ? lastSavedAt.toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <header className="sticky top-0 z-30 shadow-xs">
      {/* Top Clinical Navy Bar */}
      <div className="safe-top bg-[#0E1C33] text-white border-b border-[#B08D4B]/35">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Identity */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#142644] border border-[#B08D4B]/50 flex items-center justify-center shrink-0 shadow-inner">
              <Layers className="w-5 h-5 text-[#DFD3BA]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
                  {APP_NAME}
                </h1>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold tracking-wide bg-[#1E355B] text-[#DFD3BA] border border-[#B08D4B]/30 tabular-nums">
                  16 SEMAINES
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-[#A8B6CC] truncate">
                Programme {ZONE_BY_ID[state.programZone].label}
              </p>
            </div>
          </div>

          {/* Right Controls: Sync Status + Google Auth + Settings */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Sync Status Pill when signed in */}
            {user && (
              <div
                className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#142644] border border-white/10 text-[11px] text-[#C8D3E3] tabular-nums"
                title="Synchronisation automatique sur votre compte"
              >
                {syncStatus === 'syncing' || syncStatus === 'loading' ? (
                  <>
                    <Loader2 className="w-3 h-3 text-[#DFD3BA] animate-spin" />
                    <span>Synchronisation…</span>
                  </>
                ) : syncStatus === 'error' ? (
                  <>
                    <CloudOff className="w-3 h-3 text-[#E4B4B4]" />
                    <span className="text-[#E4B4B4]">Erreur de synchro</span>
                  </>
                ) : (
                  <>
                    <Cloud className="w-3 h-3 text-[#5DB89E]" />
                    <span>{savedTimeStr ? `Synchronisé ${savedTimeStr}` : 'Synchronisé'}</span>
                  </>
                )}
              </div>
            )}

            {/* Auth Button / User Chip */}
            {authReady && !user && (
              <button
                id="btn-google-signin"
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#B08D4B] hover:bg-[#C19D59] text-[#0E1C33] transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign in with Google</span>
                <span className="sm:hidden">Connexion</span>
              </button>
            )}

            {user && (
              <div className="flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-lg bg-[#142644] border border-white/15">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'Profil'}
                    className="w-6 h-6 rounded-full object-cover border border-[#B08D4B]/60"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-[#B08D4B] text-[#0E1C33] text-[11px] font-bold flex items-center justify-center">
                    {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="hidden xl:inline text-xs font-medium text-[#E5ECF6] max-w-[130px] truncate">
                  {user.displayName || user.email}
                </span>
                <button
                  id="btn-google-signout"
                  type="button"
                  onClick={() => void signOutUser()}
                  className="p-1 rounded text-[#A8B6CC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="Se déconnecter"
                  aria-label="Se déconnecter"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Settings Toggle */}
            <button
              id="btn-open-settings"
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                settingsOpen
                  ? 'bg-[#B08D4B] text-[#0E1C33] border-[#DFD3BA]'
                  : 'bg-[#142644] hover:bg-[#1E355B] text-white border-white/15'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Réglages</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                  settingsOpen ? 'bg-[#0E1C33]/15 text-[#0E1C33]' : 'bg-[#0E1C33] text-[#DFD3BA]'
                }`}
              >
                S{state.settings.startWeek}
                {!fixedWeek && ` · ${state.settings.startPattern}`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Unsaved Changes Prompt Bar (Deferred Sign-In on Save) */}
      {authReady && !user && hasUnsavedChanges && (
        <div className="bg-[#F5EFE2] border-b border-[#DFD3BA] text-[#0E1C33]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#0E1C33]">
              Modifications non enregistrées : connectez-vous avec Google pour sauvegarder votre programme et le retrouver sur tous vos appareils.
            </span>
            <button
              type="button"
              onClick={() => void savePendingChanges()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#142644] hover:bg-[#1E355B] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Save className="w-3.5 h-3.5 text-[#DFD3BA]" />
              Enregistrer (Sign in with Google)
            </button>
          </div>
        </div>
      )}

      {/* Auth Popup Blocked / Embedded Preview Fallback Banner */}
      {(needsExternalBrowserForAuth || authError || syncError) && (
        <div
          role="alert"
          className="bg-[#F8EEEE] border-b border-[#E4C5C5] text-[#9E4747]"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="font-medium">{authError || syncError}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {needsExternalBrowserForAuth && (
                <a
                  href={getStandaloneBrowserUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#142644] text-white font-semibold hover:bg-[#1E355B]"
                >
                  Open in Browser to Sign In
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={dismissAuthPrompt}
                className="p-1 rounded hover:bg-[#9E4747]/10 cursor-pointer"
                aria-label="Fermer l’alerte"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expandable Settings & Backup Drawer Bar */}
      {settingsOpen && (
        <div className="bg-[#142644] text-white border-b border-[#B08D4B]/30 shadow-lg">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Paramétrage de la préparation &amp; Import / Export
                </h2>
                <p className="text-xs text-[#A8B6CC]">
                  Ajustez votre semaine de démarrage, la date de début et l’alternance A/B. Les séances déjà remplies restent protégées.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="p-1.5 rounded-lg text-[#A8B6CC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Fermer les réglages"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* Semaine de démarrage */}
              <div className="bg-[#0E1C33]/70 border border-white/10 rounded-lg p-3">
                <label
                  htmlFor="setting-start-week"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-[#DFD3BA] mb-1.5"
                >
                  Semaine de démarrage
                </label>
                <select
                  id="setting-start-week"
                  value={state.settings.startWeek}
                  onChange={(e) =>
                    updateSettings({ startWeek: Number(e.target.value) })
                  }
                  className="w-full bg-[#142644] border border-white/20 rounded-md px-2.5 py-1.5 text-sm text-white tabular-nums focus:outline-none focus:border-[#B08D4B]"
                >
                  {Array.from({ length: 16 }, (_, i) => i + 1).map((w) => (
                    <option key={w} value={w}>
                      Semaine {w} {w === 1 ? '(Début standard)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date de début */}
              <div className="bg-[#0E1C33]/70 border border-white/10 rounded-lg p-3">
                <label
                  htmlFor="setting-start-date"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-[#DFD3BA] mb-1.5"
                >
                  Date de début (Semaine {state.settings.startWeek})
                </label>
                <input
                  id="setting-start-date"
                  type="date"
                  value={state.settings.startDate}
                  onChange={(e) => updateSettings({ startDate: e.target.value })}
                  className="w-full bg-[#142644] border border-white/20 rounded-md px-2.5 py-1.5 text-sm text-white tabular-nums focus:outline-none focus:border-[#B08D4B]"
                />
              </div>

              {/* Alternance de départ */}
              <div className="bg-[#0E1C33]/70 border border-white/10 rounded-lg p-3">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#DFD3BA] mb-1.5">
                  Alternance Semaine {state.settings.startWeek}
                </span>
                {fixedWeek ? (
                  <p className="text-xs text-[#C8D3E3] leading-relaxed">
                    Fixe pour ce programme : {fixedWeek.filter(Boolean).join(' puis ')} chaque
                    semaine.
                  </p>
                ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {(['A-B-A', 'B-A-B'] as StartPattern[]).map((pat) => {
                    const active = state.settings.startPattern === pat;
                    return (
                      <button
                        key={pat}
                        type="button"
                        onClick={() => updateSettings({ startPattern: pat })}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                          active
                            ? 'bg-[#B08D4B] text-[#0E1C33] border-[#DFD3BA]'
                            : 'bg-[#142644] text-[#C8D3E3] border-white/15 hover:bg-[#1E355B]'
                        }`}
                      >
                        {pat}
                      </button>
                    );
                  })}
                </div>
                )}
              </div>

              {/* Export / Import */}
              <div className="bg-[#0E1C33]/70 border border-white/10 rounded-lg p-3 flex flex-col justify-between gap-2">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#DFD3BA]">
                  Sauvegarde &amp; Exports
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    id="btn-export-json"
                    type="button"
                    onClick={() => {
                      exportProgramAsJSON(state);
                      showToast('Sauvegarde JSON téléchargée.', 'ok');
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#1E355B] hover:bg-[#274473] text-xs font-medium text-white border border-white/15 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#DFD3BA]" />
                    JSON
                  </button>

                  <button
                    id="btn-import-json"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#1E355B] hover:bg-[#274473] text-xs font-medium text-white border border-white/15 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#DFD3BA]" />
                    Importer
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />

                  <button
                    id="btn-export-csv"
                    type="button"
                    onClick={() => {
                      exportProgramAsCSV(state, allExercises, allCategories);
                      showToast('Export CSV (compatible Excel) téléchargé.', 'ok');
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#B08D4B] hover:bg-[#C19D59] text-xs font-semibold text-[#0E1C33] transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    CSV Excel
                  </button>
                </div>
              </div>
            </div>

            {/* Secondary Reset Row */}
            <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A8B6CC]">
              <div className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#5DB89E]" />
                <span>
                  {user
                    ? `Synchronisation automatique active sur votre compte (${user.email ?? 'connecté'}).`
                    : 'Connectez-vous avec Google pour synchroniser votre programme sur tous vos appareils.'}
                </span>
              </div>
              <div>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#E4B4B4] hover:text-white transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Réinitialiser tout le programme
                  </button>
                ) : (
                  <div className="flex items-center gap-2 bg-[#9E4747]/30 border border-[#9E4747] rounded-md px-2.5 py-1">
                    <span className="text-white">Effacer toutes les données ?</span>
                    <button
                      type="button"
                      onClick={() => {
                        resetAllProgramData();
                        setConfirmReset(false);
                        setSettingsOpen(false);
                      }}
                      className="px-2 py-0.5 rounded bg-[#9E4747] text-white font-semibold hover:bg-[#B25454] cursor-pointer"
                    >
                      Confirmer
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-2 py-0.5 rounded bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Primary Navigation Bar */}
      <nav
        aria-label="Navigation principale"
        className="bg-white border-b border-[#E2E6EE]"
      >
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 overflow-x-auto">
          <div className="flex items-center gap-1 min-w-max">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-tab-${item.id}`}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative inline-flex items-center gap-2 px-3.5 sm:px-4 py-3 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D4B]/60 focus-visible:ring-inset ${
                    isActive
                      ? 'text-[#0E1C33] font-semibold'
                      : 'text-[#526075] hover:text-[#142644]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? 'text-[#B08D4B]' : 'text-[#526075]'
                    }`}
                  />
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                  {isActive && (
                    <span className="absolute bottom-0 left-2 right-2 h-[2.5px] rounded-t-full bg-[#B08D4B]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </header>
  );
};
