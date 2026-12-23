import type { BodyZone, SessionTemplates, SessionType, TemplateSlot } from '../types/program';

type SlotOptions = Partial<Pick<TemplateSlot, 'optional' | 'fromWeek' | 'defaultRest' | 'defaultSets'>>;

function slot(
  session: 'wu' | 'a' | 'b' | 'c',
  blockCode: string,
  categoryId: string,
  options: SlotOptions = {}
): TemplateSlot {
  const isWarmup = blockCode === 'WU';
  return {
    id: `slot-${session}-${categoryId}`,
    blockCode,
    categoryId,
    defaultSets: isWarmup ? '2-3' : '3',
    defaultGoal: isWarmup ? '30-60 sec' : 'TBD',
    defaultRest: isWarmup || options.optional ? 'as needed' : '1-2 min',
    optional: isWarmup,
    ...options,
  };
}

const optional = { optional: true } as const;
const asNeeded = { defaultRest: 'as needed' } as const;
/** Pliométrie : seule dans le bloc A, à partir de la semaine prévue par le programme */
const plyo = (fromWeek: number) => ({ optional: true, fromWeek, defaultRest: '2-3 min' }) as const;

const kneeMobility = (session: 'a' | 'b') => [
  slot(session, 'E1', 'knee_mob_flexion', optional),
  slot(session, 'E2', 'knee_mob_extension_1', optional),
  slot(session, 'E3', 'knee_mob_extension_2', optional),
];

const ankleMobility = (session: 'a' | 'b') => [
  slot(session, 'D1', 'ankle_mob_plantar_flexion', optional),
  slot(session, 'D2', 'ankle_mob_dorsiflexion', optional),
];

const lowBackMobility = (session: 'a' | 'b') => [
  slot(session, 'C1', 'lowback_mob_flexion', { ...optional, defaultSets: '1-2' }),
  slot(session, 'C2', 'lowback_mob_extension', { ...optional, defaultSets: '1-2' }),
  slot(session, 'C3', 'lowback_mob_lateral_flexion', { ...optional, defaultSets: '1-2' }),
];

/** Séances des programmes E3 Rehab autres que la hanche (codes de bloc des semaines avec pliométrie) */
export const ZONE_SESSION_TEMPLATES: Record<Exclude<BodyZone, 'hip'>, SessionTemplates> = {
  knee: {
    warmup: [
      slot('wu', 'WU', 'knee_wu_hamstring'),
      slot('wu', 'WU', 'knee_wu_quad'),
      slot('wu', 'WU', 'knee_wu_hip_groin'),
    ],
    sessionA: [
      slot('a', 'A1', 'knee_vertical_jump', plyo(4)),
      slot('a', 'B1', 'knee_split_squat'),
      slot('a', 'B2', 'knee_hamstring'),
      slot('a', 'C1', 'knee_side_plank_abduction', asNeeded),
      slot('a', 'D1', 'knee_heel_raise', asNeeded),
      slot('a', 'D2', 'knee_balance', optional),
      ...kneeMobility('a'),
    ],
    sessionB: [
      slot('b', 'A1', 'knee_horizontal_jump', plyo(4)),
      slot('b', 'B1', 'knee_step_down_squat'),
      slot('b', 'B2', 'knee_single_leg_rdl'),
      slot('b', 'C1', 'knee_adduction_hip_flexion', asNeeded),
      slot('b', 'D1', 'knee_heel_raise', asNeeded),
      slot('b', 'D2', 'knee_dorsiflexion_strength', optional),
      ...kneeMobility('b'),
    ],
  },
  ankle: {
    warmup: [
      slot('wu', 'WU', 'ankle_wu_calf'),
      slot('wu', 'WU', 'ankle_wu_dorsiflexion'),
      slot('wu', 'WU', 'ankle_wu_eversion'),
      slot('wu', 'WU', 'ankle_wu_circles'),
    ],
    sessionA: [
      slot('a', 'A1', 'ankle_jumping', plyo(3)),
      slot('a', 'B1', 'ankle_split_squat'),
      slot('a', 'B2', 'ankle_single_leg_rdl'),
      slot('a', 'C1', 'ankle_balance_1', optional),
      ...ankleMobility('a'),
    ],
    sessionB: [
      slot('b', 'A1', 'ankle_hopping', plyo(3)),
      slot('b', 'B1', 'ankle_step_down_squat'),
      slot('b', 'B2', 'ankle_heel_raise'),
      slot('b', 'C1', 'ankle_balance_2', optional),
      ...ankleMobility('b'),
    ],
  },
  low_back: {
    warmup: [
      slot('wu', 'WU', 'lowback_wu_posterior_chain'),
      slot('wu', 'WU', 'lowback_wu_hips'),
      slot('wu', 'WU', 'lowback_wu_thoracic'),
    ],
    sessionA: [
      slot('a', 'A1', 'lowback_squat'),
      slot('a', 'A2', 'lowback_lateral_trunk'),
      slot('a', 'B1', 'lowback_hip_extension'),
      slot('a', 'B2', 'lowback_trunk_flexion'),
      ...lowBackMobility('a'),
    ],
    sessionB: [
      slot('b', 'A1', 'lowback_posterior_chain'),
      slot('b', 'A2', 'lowback_hip_flexion'),
      slot('b', 'B1', 'lowback_trunk_extension'),
      slot('b', 'B2', 'lowback_trunk_rotation'),
      ...lowBackMobility('b'),
    ],
  },
  foot: {
    warmup: [slot('wu', 'WU', 'foot_wu_calf')],
    sessionA: [
      slot('a', 'A1', 'foot_split_squat'),
      slot('a', 'A2', 'foot_single_leg_rdl'),
      slot('a', 'B1', 'foot_heel_raise'),
      slot('a', 'C1', 'foot_balance_1', optional),
      slot('a', 'D1', 'foot_mob_calf', optional),
    ],
    sessionB: [slot('b', 'A1', 'foot_heel_raise')],
    sessionC: [
      slot('c', 'A1', 'foot_step_down_squat'),
      slot('c', 'A2', 'foot_bridge_side_plank'),
      slot('c', 'B1', 'foot_heel_raise'),
      slot('c', 'C1', 'foot_balance_2', optional),
      slot('c', 'D1', 'foot_mob_calf', optional),
    ],
  },
};

/** Semaine fixe des programmes sans alternance ; null = jour libre */
export const FIXED_WEEK_SESSIONS: Partial<
  Record<BodyZone, [SessionType | null, SessionType | null, SessionType | null]>
> = {
  knee: ['A', 'B', null],
  foot: ['A', 'B', 'C'],
};
