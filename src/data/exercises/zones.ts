import type { BlockScope, BodyZone, Exercise, ExerciseCategory } from '../../types/program';

export interface ZoneTip {
  condition: string;
  guidance: string;
}

export interface ZoneInfo {
  id: BodyZone;
  label: string;
  /** Nom du programme E3 Rehab d'origine */
  program: string;
  frequency: string;
  description: string;
  tips: ZoneTip[];
}

export const GENERAL_PROGRESSION_RULES = [
  {
    title: 'Validation sans douleur avant progression',
    detail:
      'Validez chaque niveau (séries, répétitions ou durée cible) avec une douleur minimale ou nulle avant de passer au niveau supérieur lors de la séance suivante.',
  },
  {
    title: 'Choix libre parmi les options d’un même niveau',
    detail:
      'Lorsqu’un niveau propose plusieurs exercices, choisissez celui qui correspond le mieux à vos objectifs, préférences, sensations et matériel disponible.',
  },
  {
    title: 'Stabilité au niveau maximal (4 à 6 semaines)',
    detail:
      'Une fois le niveau maximal atteint sur une catégorie, conservez le même exercice pendant au moins 4 à 6 semaines (en progressant sur la charge, les reps ou le contrôle) plutôt que de changer à chaque séance.',
  },
  {
    title: 'Régressions « Niveau 0 » & règle des 24 heures',
    detail:
      'Les exercices « Niveau 0 » servent de régressions si le Niveau 1 est trop exigeant ou sensible. Les séances doivent rester « stimulantes mais tolérables » : si les symptômes augmentent le lendemain (à 24h), allégez légèrement la séance suivante.',
  },
];

const HIP_TIPS: ZoneTip[] = [
  {
    condition: 'Conflit fémoro-acétabulaire (FAI) & Arthrose de hanche',
    guidance:
      'Les transitions et maintiens 90/90 en échauffement peuvent être sensibles en fin d’amplitude : adaptez l’amplitude ou passez-les si nécessaire.',
  },
  {
    condition: 'Tendinopathie des adducteurs',
    guidance:
      'La progression d’adduction (Séance B — A2) est prioritaire. Si l’étirement de l’aine est irritable au début, suspendez temporairement le Lateral Squat et le Wide Stance Hip Hinge.',
  },
  {
    condition: 'Tendinopathie des fléchisseurs de hanche',
    guidance:
      'La progression de flexion de hanche (Séance A — A3) est clé. Si l’étirement antérieur gêne en fente, ajustez l’amplitude des Split Squats.',
  },
  {
    condition: 'Tendinopathie fessière / Douleur latérale de hanche',
    guidance:
      'La progression Side Plank | Hip Abduction (Séance A — A1) est centrale. Si l’appui unipodal prolongé irrite la zone au départ, allégez les blocs B1 d’équilibre dynamique.',
  },
  {
    condition: 'Tendinopathie proximale des ischio-jambiers',
    guidance:
      'La progression Hamstring (Séance A — A2) est prioritaire. Si la mise en tension ischio-jambière est sensible, réduisez la mobilité ischios en WU et les Single Leg RDL.',
  },
  {
    condition: 'Syndrome du piriforme / Douleur fessière profonde',
    guidance:
      'Si l’étirement fessier déclenche les symptômes, allégez les exercices d’échauffement en flexion/étirement, adaptez les Single Leg RDL et utilisez une régression sur le Split Squat.',
  },
];

const KNEE_TIPS: ZoneTip[] = [
  {
    condition: 'Position à genoux ou rotations mal tolérées',
    guidance: 'Passez la mobilité hanche & aine de l’échauffement au début, puis réintroduisez-la progressivement.',
  },
  {
    condition: 'Retour au sport avec sauts',
    guidance:
      'La pliométrie est utile seulement si votre objectif comporte des sauts. À débuter au plus tôt en semaine 4, une fois les derniers niveaux de Split Squat et de Step Down | Squat atteints.',
  },
  {
    condition: 'Raideur du genou',
    guidance:
      'Ajoutez la mobilité en flexion ou en extension selon l’amplitude qui manque ; le vélo d’appartement aide aussi la flexion. Après une prothèse, ne forcez pas le talon jusqu’à la fesse.',
  },
  {
    condition: 'Entorse du ligament collatéral médial (LLI / MCL)',
    guidance: 'Orientez-vous vers la filière adduction, en progressant vers les Copenhagen Planks.',
  },
  {
    condition: 'Retour à la course rapide',
    guidance: 'La filière flexion de hanche (Séance B — C1) est à privilégier.',
  },
];

const ANKLE_TIPS: ZoneTip[] = [
  {
    condition: 'Entorse récente',
    guidance:
      'Gardez les cercles de cheville et la force en éversion à l’échauffement. Évitez les appuis à genoux sur la cheville en flexion plantaire juste après la blessure.',
  },
  {
    condition: 'Cheville déjà fonctionnelle',
    guidance: 'Les cercles de cheville et l’éversion peuvent être passés à l’échauffement.',
  },
  {
    condition: 'Retour au sport avec sauts et changements de direction',
    guidance:
      'Pliométrie au plus tôt en semaine 3 : les sauts après les derniers niveaux de Split Squat et de Step Down | Squat, les rebonds après le Niveau 4 de Heel Raise.',
  },
  {
    condition: 'Jiu-jitsu, natation',
    guidance: 'La mobilité en flexion plantaire est particulièrement utile pour ces pratiques.',
  },
];

const LOW_BACK_TIPS: ZoneTip[] = [
  {
    condition: 'Longues périodes assises',
    guidance: 'Les exercices d’échauffement peuvent servir de pauses actives, y compris les jours sans séance.',
  },
  {
    condition: 'Soulagement en extension',
    guidance: 'Si l’extension vous soulage, répétez la mobilité en extension dans la journée.',
  },
  {
    condition: 'Flexion redoutée ou évitée',
    guidance: 'Réexposez-vous progressivement à la flexion, en commençant par une petite amplitude bien tolérée.',
  },
];

const FOOT_TIPS: ZoneTip[] = [
  {
    condition: 'Choisir entre programme de base et programme complet',
    guidance:
      'De base : routine quotidienne et Heel Raise 3 fois par semaine. Complet : mêmes éléments, plus le reste des séances A et C.',
  },
  {
    condition: 'Talon très irritable',
    guidance: 'La mobilité des mollets à l’échauffement peut réveiller la douleur : gardez-la pour plus tard.',
  },
  {
    condition: 'Doser la charge',
    guidance:
      'Un inconfort tolérable pendant l’exercice est acceptable : jugez surtout la réaction du lendemain. Suivre votre nombre de pas aide à éviter les pics d’activité.',
  },
];

export const BODY_ZONES: ZoneInfo[] = [
  {
    id: 'hip',
    label: 'Hanche',
    program: 'Hip Resilience',
    frequency: '3 séances par semaine, A et B en alternance',
    description: 'Renforcement, mobilité et contrôle de la hanche et de l’aine.',
    tips: HIP_TIPS,
  },
  {
    id: 'knee',
    label: 'Genou',
    program: 'Knee Resilience',
    frequency: '2 séances par semaine, A puis B',
    description: 'Quadriceps, ischios, mollets et hanche, avec pliométrie et mobilité du genou en option.',
    tips: KNEE_TIPS,
  },
  {
    id: 'ankle',
    label: 'Cheville',
    program: 'Ankle Resilience',
    frequency: '3 séances par semaine, A et B en alternance',
    description: 'Mollets, équilibre et force des jambes, avec sauts et rebonds en option.',
    tips: ANKLE_TIPS,
  },
  {
    id: 'low_back',
    label: 'Bas du dos',
    program: 'Low Back Resilience',
    frequency: '3 séances par semaine, A et B en alternance',
    description: 'Tronc dans toutes les directions, hanches et jambes, avec mobilité lombaire en option.',
    tips: LOW_BACK_TIPS,
  },
  {
    id: 'foot',
    label: 'Fascia plantaire',
    program: 'Plantar Fasciitis',
    frequency: 'Routine quotidienne et 3 séances par semaine (A, B, C)',
    description: 'Routine du pied, mollets, équilibre et force des jambes.',
    tips: FOOT_TIPS,
  },
];

export const ZONE_BY_ID = Object.fromEntries(BODY_ZONES.map((z) => [z.id, z])) as Record<
  BodyZone,
  ZoneInfo
>;

/** Ordre d'affichage : de la routine quotidienne à la mobilité de fin de séance */
export const SCOPE_ORDER: BlockScope[] = ['DAILY', 'WU', 'A', 'B', 'C', 'MOB'];

export const SCOPE_LABELS: Record<BlockScope, string> = {
  DAILY: 'Routine quotidienne',
  WU: 'Échauffement',
  A: 'Séance A',
  B: 'Séance B',
  C: 'Séance C',
  MOB: 'Mobilité',
};

export function getCategoryZone(category: Pick<ExerciseCategory, 'zone'> | undefined): BodyZone {
  return category?.zone ?? 'hip';
}

/** Séances d'une catégorie, la principale en premier (ex. "Séance A + B + C") */
export function getCategoryScopeLabel(category: ExerciseCategory): string {
  return [SCOPE_LABELS[category.sessionScope], ...(category.alsoInScopes ?? [])].join(' + ');
}

/** Vrai si l'exercice se travaille dans cette séance, y compris via une progression partagée */
export function exerciseMatchesScope(
  exercise: Pick<Exercise, 'sessionScope'>,
  category: ExerciseCategory | undefined,
  scope: BlockScope
): boolean {
  return exercise.sessionScope === scope || Boolean(category?.alsoInScopes?.includes(scope));
}

/** Regroupe des catégories par séance, dans l'ordre d'affichage */
export function groupCategoriesByScope(
  categories: ExerciseCategory[]
): { scope: BlockScope; categories: ExerciseCategory[] }[] {
  return SCOPE_ORDER.map((scope) => ({
    scope,
    categories: categories.filter((c) => c.sessionScope === scope),
  })).filter((g) => g.categories.length > 0);
}
