import React, { useEffect } from 'react';
import { BookOpen, ShieldCheck, X } from 'lucide-react';
import { SCIENTIFIC_SOURCES } from '../engine/presets';

interface SourcesModalProps {
  open: boolean;
  onClose: () => void;
}

export const SourcesModal: React.FC<SourcesModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hybrid-sources-title"
      className="safe-overlay fixed inset-0 z-50 flex items-center justify-center bg-[#0E1C33]/65 backdrop-blur-xs p-3 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#E2E6EE] rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#0E1C33] text-white border-b border-[#B08D4B]/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-[#DFD3BA] shrink-0" />
            <div className="min-w-0">
              <h3 id="hybrid-sources-title" className="text-base sm:text-lg font-extrabold truncate">
                Sources scientifiques &amp; Méthodologie
              </h3>
              <p className="text-xs text-[#DFD3BA]">
                Fondements physiologiques et biomécaniques du moteur Course × Vélo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre Sources"
            className="p-2 rounded-xl text-[#A8B6CC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-3 bg-[#F7F8FA]">
          <div className="p-3.5 rounded-xl bg-[#EEF2F7] border border-[#D4DDE9] flex items-start gap-2.5 text-xs text-[#142644] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#2E6F5E] shrink-0 mt-0.5" />
            <p>
              Ce planificateur macro permet de structurer vos volumes hebdomadaires Course à pied et
              Vélo (route / home trainer) afin de construire une forte charge aérobie tout en
              maîtrisant les contraintes mécaniques des impacts en course à pied.
            </p>
          </div>

          {SCIENTIFIC_SOURCES.map((src) => (
            <article
              key={src.id}
              className="p-4 rounded-xl bg-white border border-[#E2E6EE] space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-[#0E1C33]">{src.authors}</h4>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]">
                  {src.tag}
                </span>
              </div>
              <p className="text-xs italic text-[#142644]">{src.title}</p>
              <p className="text-xs text-[#526075] leading-relaxed pt-0.5">{src.application}</p>
            </article>
          ))}
        </div>

        <div className="px-5 py-3 bg-white border-t border-[#E2E6EE] flex items-center justify-between gap-3 text-xs text-[#526075]">
          <span>
            Formule Canova : allure(P) = allure cible / (P / 100) · Plafond BJSM : max 30 j × 1,10
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#142644] hover:bg-[#1E355B] text-white font-bold text-xs cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
