import type { Exercise, ExerciseCategory } from '../../types/program';
import { ANKLE_CATEGORIES, ANKLE_EXERCISES } from './ankle';
import { FOOT_CATEGORIES, FOOT_EXERCISES } from './foot';
import { HIP_CATEGORIES, HIP_EXERCISES } from './hip';
import { KNEE_CATEGORIES, KNEE_EXERCISES } from './knee';
import { LOW_BACK_CATEGORIES, LOW_BACK_EXERCISES } from './lowBack';

export * from './zones';

/** Une base par zone du corps : les exercices communs à plusieurs programmes existent dans chaque zone. */
export const OFFICIAL_CATEGORIES: ExerciseCategory[] = [
  ...HIP_CATEGORIES,
  ...KNEE_CATEGORIES,
  ...ANKLE_CATEGORIES,
  ...LOW_BACK_CATEGORIES,
  ...FOOT_CATEGORIES,
];

export const OFFICIAL_EXERCISES: Exercise[] = [
  ...HIP_EXERCISES,
  ...KNEE_EXERCISES,
  ...ANKLE_EXERCISES,
  ...LOW_BACK_EXERCISES,
  ...FOOT_EXERCISES,
];
