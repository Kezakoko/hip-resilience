import type { PainLog } from '../types/program';

export type ToleranceLevel = 'none' | 'ok' | 'watch' | 'reduce';

export interface ToleranceAssessment {
  level: ToleranceLevel;
  label: string;
  shortLabel: string;
  advice: string;
  color: string;
  bgColor: string;
  borderColor: string;
}

/**
 * Règle des 24 heures & tolérance clinique (Hip Resilience) :
 * - Vert (#2E6F5E) : douleur pendant <= 3/10 ET réaction à 24h <= 3/10 (et hausse <= +1)
 * - Doré (#B08D4B) : douleur 4-5/10 OU hausse modérée à 24h (+2 pts)
 * - Bordeaux (#9E4747) : douleur >= 6/10 OU réaction 24h >= 6/10 OU forte poussée (+3 pts)
 */
export function assessPainTolerance(pain: PainLog): ToleranceAssessment {
  const d = pain.during;
  const a = pain.after24h;

  if (d === null && a === null) {
    return {
      level: 'none',
      label: 'Non renseigné',
      shortLabel: 'À évaluer',
      advice: 'Notez votre ressenti pendant la séance et la réaction le lendemain (24h).',
      color: '#526075',
      bgColor: '#F7F8FA',
      borderColor: '#E2E6EE',
    };
  }

  const maxScore = Math.max(d ?? 0, a ?? 0);
  const delta24h = d !== null && a !== null ? a - d : 0;

  if (maxScore >= 6 || delta24h >= 3) {
    return {
      level: 'reduce',
      label: 'À alléger / Régresser',
      shortLabel: 'À alléger',
      advice:
        'Symptômes élevés ou hausse marquée à 24h : réduisez le volume/la charge ou utilisez une régression à la séance suivante.',
      color: '#9E4747',
      bgColor: '#F8EEEE',
      borderColor: '#E4C5C5',
    };
  }

  if (maxScore >= 4 || delta24h >= 2) {
    return {
      level: 'watch',
      label: 'À surveiller',
      shortLabel: 'Vigilance',
      advice:
        'Inconfort modéré ou sensibilité à 24h : stabilisez ce niveau avant de progresser et observez la récupération.',
      color: '#8C6D32',
      bgColor: '#F5EFE2',
      borderColor: '#DFD3BA',
    };
  }

  return {
    level: 'ok',
    label: 'Tolérable / Validé',
    shortLabel: 'Tolérable',
    advice: 'Charge bien tolérée (≤ 3/10 et stable à 24h). Continuez ou progressez si les critères sont atteints.',
    color: '#2E6F5E',
    bgColor: '#EDF5F2',
    borderColor: '#C5DFD7',
  };
}

/** Analyse un objectif ou un repos (ex. "60 sec ea", "45 sec", "60-75 sec ea", "1-2 min") pour pré-configurer le chrono */
export function parseTimerSuggestion(
  goal: string,
  rest: string,
  isUnilateral?: boolean
): { mode: 'countdown' | 'bilateral'; seconds: number } {
  const g = goal.toLowerCase();
  const hasSec = g.includes('sec') || g.includes(' s');
  const unilateral = isUnilateral || g.includes('ea') || g.includes('/côté') || g.includes('côté');

  if (hasSec) {
    const nums = g.match(/\d+/g);
    if (nums && nums.length > 0) {
      const sec = parseInt(nums[0], 10);
      if (sec >= 10 && sec <= 300) {
        return {
          mode: unilateral ? 'bilateral' : 'countdown',
          seconds: sec,
        };
      }
    }
  }

  const r = rest.toLowerCase();
  const minSecMatch = r.match(/(\d+)\s*min\s*(\d+)/);
  if (minSecMatch) {
    const totalSec = parseInt(minSecMatch[1], 10) * 60 + parseInt(minSecMatch[2], 10);
    if (totalSec > 0) {
      return { mode: 'countdown', seconds: totalSec };
    }
  }
  if (r.includes('min')) {
    const rangeMatch = r.match(/(\d+)\s*[-–]\s*(\d+)\s*min/);
    if (rangeMatch) {
      const avg = Math.round(
        ((parseInt(rangeMatch[1], 10) + parseInt(rangeMatch[2], 10)) / 2) * 60
      );
      return { mode: 'countdown', seconds: avg };
    }
    const nums = r.match(/\d+/g);
    if (nums && nums.length >= 1) {
      return { mode: 'countdown', seconds: parseInt(nums[0], 10) * 60 };
    }
  }
  if (r.includes('sec')) {
    const nums = r.match(/\d+/g);
    if (nums && nums.length > 0) {
      return { mode: 'countdown', seconds: parseInt(nums[0], 10) };
    }
  }

  return { mode: 'countdown', seconds: 90 };
}
