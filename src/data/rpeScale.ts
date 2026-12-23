import type { ChronoRpeEntry } from '../types/program';

export interface RpeReferenceLevel {
  levelBadge: string;
  rpes: number[];
  label: string;
  zone: string;
  shortZone: string;
  hex: string;
  rgb: [number, number, number];
  respiration: string;
  ressentiMusculaire: string;
  testParole: string;
}

export interface RpeScaleItem {
  rpe: number;
  levelBadge: string;
  label: string;
  zone: string;
  shortZone: string;
  hex: string;
  rgb: [number, number, number];
  btnBg: string;
  btnBorder: string;
  badgeBg: string;
  respiration: string;
  ressentiMusculaire: string;
  testParole: string;
}

export interface TrainingZoneModel {
  key: 'Z1_TID' | 'Z2_TID' | 'Z3_TID';
  name: string;
  subtitle: string;
  rpeRange: string;
  rpes: number[];
  hex: string;
  rgb: [number, number, number];
}

export interface ChronoRpeSegment {
  id: string;
  index: number;
  rpe: number;
  startMs: number;
  endMs: number;
  durationMs: number;
  note: string;
  isSynthetic: boolean;
}

/**
 * RÉFÉRENTIEL PHYSIOLOGIQUE EXACT DE L'ÉCHELLE RPE (MOT POUR MOT)
 * MODÈLE À 3 ZONES PHYSIOLOGIQUES : Z1 (≤ SV1), Z2 (SV1–SV2), Z3 (> SV2)
 */
export const RPE_REFERENCE_LEVELS: RpeReferenceLevel[] = [
  {
    levelBadge: '1-2',
    rpes: [1, 2],
    label: 'TRÈS FACILE',
    zone: 'Z1 — Basse intensité (≤ SV1)',
    shortZone: 'Z1',
    hex: '#0ea5e9',
    rgb: [14, 165, 233],
    respiration:
      'Respiration nasale exclusive, calme et totalement naturelle. Aucune accélération perceptible du rythme.',
    ressentiMusculaire:
      'Sensation de légèreté totale. Les jambes tournent toutes seules. Idéal pour la récupération active et faire circuler le sang.',
    testParole:
      'On peut chanter, raconter sa journée ou tenir un long monologue sans jamais avoir besoin de chercher son souffle.',
  },
  {
    levelBadge: '3',
    rpes: [3],
    label: 'FACILE',
    zone: 'Z1 — Basse intensité (≤ SV1)',
    shortZone: 'Z1',
    hex: '#10b981',
    rgb: [16, 185, 129],
    respiration:
      'Rythme respiratoire régulier et très confortable. La respiration par le nez reste fluide et amplement suffisante.',
    ressentiMusculaire:
      "Engagement musculaire très faible. Sensation de pouvoir maintenir cette allure pendant des heures. L'effort semble naturel et sans contrainte.",
    testParole:
      'La conversation est totalement normale, on peut faire des phrases longues et complexes sans aucune interruption.',
  },
  {
    levelBadge: '4',
    rpes: [4],
    label: 'MODÉRÉ',
    zone: 'Z2 — Modérée / Seuil (SV1–SV2)',
    shortZone: 'Z2',
    hex: '#eab308',
    rgb: [234, 179, 8],
    respiration:
      "Le souffle s'accélère et s'approfondit légèrement, mais reste parfaitement maîtrisé. L'effort devient conscient.",
    ressentiMusculaire:
      'Les muscles commencent à chauffer doucement, première apparition de sudation. La foulée ou le pédalage reste dynamique et agréable.',
    testParole:
      'On peut toujours discuter, mais on commence à devoir ponctuer ses phrases de légères respirations. Les monologues deviennent difficiles.',
  },
  {
    levelBadge: '5',
    rpes: [5],
    label: 'ASSEZ DUR',
    zone: 'Z2 — Modérée / Seuil (SV1–SV2)',
    shortZone: 'Z2',
    hex: '#f59e0b',
    rgb: [245, 158, 11],
    respiration:
      "Le rythme respiratoire est nettement plus rapide. On entre dans un effort qui demande de l'attention pour contrôler son souffle.",
    ressentiMusculaire:
      "Une tension musculaire s'installe progressivement. L'effort est continu et soutenu, la fatigue s'accumule lentement mais sûrement.",
    testParole:
      'Les conversations se réduisent à des phrases courtes de 4 à 5 mots. On doit systématiquement reprendre son souffle entre chaque phrase.',
  },
  {
    levelBadge: '6',
    rpes: [6],
    label: 'DUR',
    zone: 'Z2 — Modérée / Seuil (SV1–SV2)',
    shortZone: 'Z2',
    hex: '#f97316',
    rgb: [249, 115, 22],
    respiration:
      "Respiration forte, rythmée et sonore. Le besoin en oxygène est important. L'effort devient véritablement inconfortable.",
    ressentiMusculaire:
      "Sensation de lourdeur qui commence à apparaître. L'acide lactique se fait sentir, demandant un fort engagement mental pour ne pas ralentir.",
    testParole:
      'On ne peut prononcer que quelques mots isolés (2 à 3 mots maximum). Tenir une discussion est devenu impossible.',
  },
  {
    levelBadge: '7',
    rpes: [7],
    label: 'TRÈS DUR',
    zone: 'Z2 — Modérée / Seuil (SV1–SV2)',
    shortZone: 'Z2',
    hex: '#ea580c',
    rgb: [234, 88, 12],
    respiration:
      "Halètement très marqué. Le rythme respiratoire est proche de son maximum pour essayer d'oxygéner l'organisme.",
    ressentiMusculaire:
      "Sensation de brûlure musculaire prononcée. Maintenir l'effort devient un véritable combat psychologique contre la fatigue et la douleur.",
    testParole:
      "La communication se limite au strict minimum. On ne répond que par 'oui', 'non' ou par des gestes.",
  },
  {
    levelBadge: '8',
    rpes: [8],
    label: 'TRÈS, TRÈS DUR',
    zone: 'Z3 — Haute intensité (> SV2)',
    shortZone: 'Z3',
    hex: '#e11d48',
    rgb: [225, 29, 72],
    respiration:
      'Respiration très saccadée et bruyante. On a la sensation de chercher son air en permanence. Rythme insoutenable à long terme.',
    ressentiMusculaire:
      "Brûlure musculaire intense et généralisée. L'accumulation d'acide lactique est massive, rendant chaque mouvement extrêmement pénible.",
    testParole:
      "Parler est totalement impossible. Toute l'énergie et la concentration sont focalisées sur le maintien de l'allure.",
  },
  {
    levelBadge: '9',
    rpes: [9],
    label: 'PRESQUE MAXIMAL',
    zone: 'Z3 — Haute intensité (> SV2)',
    shortZone: 'Z3',
    hex: '#be123c',
    rgb: [190, 18, 60],
    respiration:
      "Détresse respiratoire aiguë. Souffle extrêmement court et haletant, avec l'impression de ne plus pouvoir inspirer suffisamment.",
    ressentiMusculaire:
      "Douleur musculaire extrême. Les jambes semblent dures comme de la pierre, entraînant une perte d'efficacité motrice et de coordination.",
    testParole:
      "Impossible de sortir le moindre son. La mâchoire est serrée, le visage crispé par l'intensité de la souffrance.",
  },
  {
    levelBadge: '10',
    rpes: [10],
    label: 'MAXIMAL',
    zone: 'Z3 — Haute intensité (> SV2)',
    shortZone: 'Z3',
    hex: '#7e22ce',
    rgb: [126, 34, 206],
    respiration:
      "Incapacité totale à suivre le rythme respiratoire exigé. Sensation d'avoir les poumons en feu. Arrêt imminent.",
    ressentiMusculaire:
      "Défaillance neuromusculaire totale. Épuisement nerveux et physique qui force l'arrêt complet de l'exercice au bout de quelques secondes.",
    testParole:
      "Silence absolu. Le système nerveux coupe tout ce qui n'est pas strictement vital pour la contraction musculaire.",
  },
];

export const RPE_SCALE: Record<number, RpeScaleItem> = {
  0: {
    rpe: 0,
    levelBadge: '0',
    label: 'Non défini',
    zone: 'Hors zone',
    shortZone: '—',
    hex: '#94a3b8',
    rgb: [148, 163, 184],
    btnBg: 'bg-slate-100',
    btnBorder: 'border-slate-300',
    badgeBg: 'bg-slate-200 text-slate-700',
    respiration: '',
    ressentiMusculaire: '',
    testParole: '',
  },
  1: {
    ...RPE_REFERENCE_LEVELS[0],
    rpe: 1,
    btnBg: 'bg-sky-50/85 hover:bg-sky-100',
    btnBorder: 'border-sky-200',
    badgeBg: 'bg-sky-100 text-sky-800',
  },
  2: {
    ...RPE_REFERENCE_LEVELS[0],
    rpe: 2,
    hex: '#0284c7',
    rgb: [2, 132, 199],
    btnBg: 'bg-sky-50/85 hover:bg-sky-100',
    btnBorder: 'border-sky-200',
    badgeBg: 'bg-sky-100 text-sky-800',
  },
  3: {
    ...RPE_REFERENCE_LEVELS[1],
    rpe: 3,
    btnBg: 'bg-emerald-50/85 hover:bg-emerald-100',
    btnBorder: 'border-emerald-200',
    badgeBg: 'bg-emerald-100 text-emerald-800',
  },
  4: {
    ...RPE_REFERENCE_LEVELS[2],
    rpe: 4,
    btnBg: 'bg-yellow-50/85 hover:bg-yellow-100',
    btnBorder: 'border-yellow-200',
    badgeBg: 'bg-yellow-100 text-yellow-900',
  },
  5: {
    ...RPE_REFERENCE_LEVELS[3],
    rpe: 5,
    btnBg: 'bg-amber-50/85 hover:bg-amber-100',
    btnBorder: 'border-amber-200',
    badgeBg: 'bg-amber-100 text-amber-900',
  },
  6: {
    ...RPE_REFERENCE_LEVELS[4],
    rpe: 6,
    btnBg: 'bg-orange-50/85 hover:bg-orange-100',
    btnBorder: 'border-orange-200',
    badgeBg: 'bg-orange-100 text-orange-900',
  },
  7: {
    ...RPE_REFERENCE_LEVELS[5],
    rpe: 7,
    btnBg: 'bg-orange-100/75 hover:bg-orange-200/75',
    btnBorder: 'border-orange-300',
    badgeBg: 'bg-orange-100 text-orange-950',
  },
  8: {
    ...RPE_REFERENCE_LEVELS[6],
    rpe: 8,
    btnBg: 'bg-rose-50/85 hover:bg-rose-100',
    btnBorder: 'border-rose-200',
    badgeBg: 'bg-rose-100 text-rose-900',
  },
  9: {
    ...RPE_REFERENCE_LEVELS[7],
    rpe: 9,
    btnBg: 'bg-rose-100/75 hover:bg-rose-200/75',
    btnBorder: 'border-rose-300',
    badgeBg: 'bg-rose-100 text-rose-950',
  },
  10: {
    ...RPE_REFERENCE_LEVELS[8],
    rpe: 10,
    btnBg: 'bg-purple-50/85 hover:bg-purple-100',
    btnBorder: 'border-purple-200',
    badgeBg: 'bg-purple-100 text-purple-900',
  },
};

export const THREE_ZONES_MODEL: TrainingZoneModel[] = [
  {
    key: 'Z1_TID',
    name: 'Zone 1 — Basse intensité (≤ SV1)',
    subtitle: 'Récupération & Endurance fondamentale',
    rpeRange: 'RPE 1–3',
    rpes: [1, 2, 3],
    hex: '#10b981',
    rgb: [16, 185, 129],
  },
  {
    key: 'Z2_TID',
    name: 'Zone 2 — Modérée / Seuil (SV1–SV2)',
    subtitle: 'Tempo & Seuils aérobie / anaérobie',
    rpeRange: 'RPE 4–7',
    rpes: [4, 5, 6, 7],
    hex: '#f59e0b',
    rgb: [245, 158, 11],
  },
  {
    key: 'Z3_TID',
    name: 'Zone 3 — Haute intensité (> SV2)',
    subtitle: 'VMA/PMA, Capacité anaérobie & Sprint',
    rpeRange: 'RPE 8–10',
    rpes: [8, 9, 10],
    hex: '#e11d48',
    rgb: [225, 29, 72],
  },
];

export function getRpeMeta(rpe: number): RpeScaleItem {
  return RPE_SCALE[rpe] ?? RPE_SCALE[0];
}

export function formatChronoDuration(ms: number, includeTenths = false): string {
  const safeMs = Math.max(0, Math.floor(ms));
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const tenths = Math.floor((safeMs % 1000) / 100);

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const base = hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
  return includeTenths ? `${base}.${tenths}` : base;
}

export function formatFrenchSessionDate(d = new Date()): string {
  return d.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function buildChronoTimelineSegments(
  entries: ChronoRpeEntry[],
  currentElapsedMs: number
): { segments: ChronoRpeSegment[]; totalMs: number } {
  const currentTotalMs = Math.round(Math.max(0, currentElapsedMs));
  if (entries.length === 0) {
    return { segments: [], totalMs: currentTotalMs };
  }

  const sorted = [...entries].sort((a, b) => a.startMs - b.startMs);
  const segments: ChronoRpeSegment[] = [];

  if (sorted[0].startMs > 500) {
    segments.push({
      id: 'initial_untagged',
      index: 0,
      rpe: 0,
      startMs: 0,
      endMs: sorted[0].startMs,
      durationMs: sorted[0].startMs,
      note: 'Avant 1er RPE',
      isSynthetic: true,
    });
  }

  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];
    const nextStart =
      i < sorted.length - 1
        ? sorted[i + 1].startMs
        : Math.max(currentTotalMs, current.startMs);

    segments.push({
      id: current.id,
      index: i + 1,
      rpe: current.rpe,
      startMs: current.startMs,
      endMs: nextStart,
      durationMs: Math.max(0, nextStart - current.startMs),
      note: current.note || '',
      isSynthetic: false,
    });
  }

  const totalMs =
    segments.length > 0 ? segments[segments.length - 1].endMs : currentTotalMs;
  return { segments, totalMs };
}
