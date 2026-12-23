import { APP_SLUG } from '../data/brand';
import { getCategoryZone, ZONE_BY_ID } from '../data/exercises';
import { getWeekDateRange, isWarmupEntry } from '../data/templates';
import type { Exercise, ExerciseCategory, ProgramState } from '../types/program';
import { assessPainTolerance } from './painUtils';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  const needsQuotes = /[;"\n\r,]/.test(str);
  const escaped = str.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

export function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportProgramAsJSON(state: ProgramState) {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const payload = JSON.stringify(state, null, 2);
  triggerFileDownload(
    payload,
    `${APP_SLUG}-sauvegarde-${dateStamp}.json`,
    'application/json;charset=utf-8'
  );
}

export function exportProgramAsCSV(
  state: ProgramState,
  allExercises: Exercise[],
  allCategories: ExerciseCategory[]
) {
  const exMap = new Map(allExercises.map((e) => [e.id, e]));
  const catMap = new Map(allCategories.map((c) => [c.id, c]));

  const headers = [
    'Semaine',
    'Dates',
    'Jour / Bloc',
    'Séance',
    'Code Bloc',
    'Optionnel',
    'Zone',
    'Catégorie',
    'Exercice',
    'Niveau',
    'Séries',
    'Objectif (Reps / Durée)',
    'Repos',
    'Séries cochées',
    'Exercice validé',
    'Notes',
    'Douleur séance (/10)',
    'Réaction 24h (/10)',
    'Statut tolérance',
    'Bilan séance',
  ];

  const rows: string[][] = [headers];

  for (const week of state.weeks) {
    const dateRange = getWeekDateRange(
      week.weekNumber,
      state.settings.startWeek,
      state.settings.startDate
    ).label;

    const hasPerDayWarmup = week.days.some((d) => d.entries.some(isWarmupEntry));

    // Legacy week-level warmup rows (only if days don't already have per-session WU rows)
    if (!hasPerDayWarmup) {
      for (const entry of week.warmup) {
        const ex = entry.exerciseId ? exMap.get(entry.exerciseId) : undefined;
        const cat = catMap.get(entry.categoryId);
        const exName = ex ? ex.name : entry.customExerciseName || '(Non sélectionné)';
        const checkedCount = entry.completedSets.filter(Boolean).length;
        rows.push([
          `S${week.weekNumber}`,
          dateRange,
          'Échauffement',
          'WU',
          entry.blockCode,
          entry.optional ? 'Oui' : 'Non',
          ZONE_BY_ID[getCategoryZone(cat)].label,
          cat?.name ?? entry.categoryId,
          exName,
          ex?.level !== null && ex?.level !== undefined ? `Niveau ${ex.level}` : 'Mobilité',
          entry.sets,
          entry.goal,
          entry.rest,
          `${checkedCount}/${entry.completedSets.length}`,
          entry.completed ? 'Oui' : 'Non',
          entry.notes,
          '',
          '',
          '',
          '',
        ]);
      }
    }

    // Days 1..3
    for (const day of week.days) {
      const tolerance = assessPainTolerance(day.pain);
      for (const entry of day.entries) {
        const ex = entry.exerciseId ? exMap.get(entry.exerciseId) : undefined;
        const cat = catMap.get(entry.categoryId);
        const exName = ex ? ex.name : entry.customExerciseName || '(Non sélectionné)';
        const checkedCount = entry.completedSets.filter(Boolean).length;
        rows.push([
          `S${week.weekNumber}`,
          dateRange,
          `Jour ${day.dayIndex}`,
          `Séance ${day.sessionType}`,
          entry.blockCode,
          entry.optional ? 'Oui' : 'Non',
          ZONE_BY_ID[getCategoryZone(cat)].label,
          cat?.name ?? entry.categoryId,
          exName,
          ex?.level !== null && ex?.level !== undefined ? `Niveau ${ex.level}` : 'Libre',
          entry.sets,
          entry.goal,
          entry.rest,
          `${checkedCount}/${entry.completedSets.length}`,
          entry.completed ? 'Oui' : 'Non',
          entry.notes,
          day.pain.during !== null ? String(day.pain.during) : '',
          day.pain.after24h !== null ? String(day.pain.after24h) : '',
          tolerance.level !== 'none' ? tolerance.label : '',
          day.pain.summary,
        ]);
      }
    }
  }

  // UTF-8 BOM + semicolon separator for seamless Excel opening in French locale
  const csvContent =
    '\uFEFF' +
    rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(';')).join('\r\n');

  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerFileDownload(
    csvContent,
    `${APP_SLUG}-journal-${dateStamp}.csv`,
    'text/csv;charset=utf-8'
  );
}
