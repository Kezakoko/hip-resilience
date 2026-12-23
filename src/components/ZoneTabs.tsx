import React from 'react';
import { BODY_ZONES } from '../data/exercises';
import type { BodyZone } from '../types/program';

interface ZoneTabsProps {
  value: BodyZone;
  onChange: (zone: BodyZone) => void;
  /** Nombre d'exercices affiché sur chaque onglet */
  counts?: Record<BodyZone, number>;
  idPrefix: string;
  size?: 'md' | 'sm';
}

/** Onglets de zone du corps : chaque zone ouvre sa propre base d'exercices */
export const ZoneTabs: React.FC<ZoneTabsProps> = ({
  value,
  onChange,
  counts,
  idPrefix,
  size = 'md',
}) => (
  <div role="group" aria-label="Zone du corps" className="flex flex-wrap gap-1.5">
    {BODY_ZONES.map((zone) => {
      const active = zone.id === value;
      return (
        <button
          key={zone.id}
          id={`${idPrefix}-zone-${zone.id}`}
          type="button"
          aria-pressed={active}
          onClick={() => onChange(zone.id)}
          className={`inline-flex items-center gap-2 rounded-lg border font-bold transition-colors cursor-pointer ${
            size === 'md' ? 'px-3.5 py-2 text-sm' : 'px-2.5 py-1.5 text-xs'
          } ${
            active
              ? 'bg-[#142644] border-[#142644] text-white'
              : 'bg-white border-[#E2E6EE] text-[#142644] hover:border-[#B08D4B]'
          }`}
        >
          {zone.label}
          {counts && (
            <span
              className={`text-[11px] font-semibold tabular-nums ${
                active ? 'text-[#DFD3BA]' : 'text-[#526075]'
              }`}
            >
              {counts[zone.id]}
            </span>
          )}
        </button>
      );
    })}
  </div>
);
