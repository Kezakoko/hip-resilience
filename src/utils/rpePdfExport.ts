import { jsPDF } from 'jspdf';
import {
  buildChronoTimelineSegments,
  formatChronoDuration,
  getRpeMeta,
  RPE_REFERENCE_LEVELS,
  THREE_ZONES_MODEL,
} from '../data/rpeScale';
import type { ChronoRpeEntry, ChronoSport } from '../types/program';

export interface ChronoPdfPayload {
  sessionTitle: string;
  sport: ChronoSport;
  sessionDate: string;
  elapsedMs: number;
  entries: ChronoRpeEntry[];
}

export function exportChronoTimelineToPDF(payload: ChronoPdfPayload): {
  ok: boolean;
  filename?: string;
  error?: string;
} {
  if (payload.entries.length === 0) {
    return {
      ok: false,
      error: 'Enregistrez au moins un palier RPE avant d’exporter en PDF.',
    };
  }

  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 14;
    const contentW = pageW - margin * 2;

    const { segments, totalMs } = buildChronoTimelineSegments(
      payload.entries,
      payload.elapsedMs
    );
    const titleText =
      (payload.sessionTitle || '').trim() || "Test d'effort — Évaluation des zones RPE";
    const sportLabel =
      payload.sport === 'running' ? 'Course à pied' : 'Cyclisme / Vélo';

    // 1. BANDEAU D'EN-TÊTE DU RAPPORT (Navy Nuit #0E1C33)
    doc.setFillColor(14, 28, 51);
    doc.rect(0, 0, pageW, 30, 'F');
    doc.setFillColor(176, 141, 75);
    doc.rect(0, 29.2, pageW, 0.8, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('ChronologicRPE — Rapport de Test d’Effort', margin, 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(223, 211, 186);
    doc.text(titleText, margin, 19);

    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text(
      `Discipline : ${sportLabel}   |   Date : ${payload.sessionDate}   |   Durée totale : ${formatChronoDuration(totalMs)}`,
      margin,
      25.5
    );

    let cursorY = 38;

    // 2. FRISE CHRONOLOGIQUE PROPORTIONNELLE
    doc.setTextColor(14, 28, 51);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(
      '1. Frise chronologique proportionnelle & instants de changement',
      margin,
      cursorY
    );
    cursorY += 4;

    const barH = 10;
    const safeTotal = Math.max(totalMs, 1000);
    let barX = margin;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, cursorY, contentW, barH, 'F');

    segments.forEach((seg) => {
      const segW = (seg.durationMs / safeTotal) * contentW;
      if (segW <= 0.3) return;
      const meta = getRpeMeta(seg.rpe);
      doc.setFillColor(...meta.rgb);
      doc.rect(barX, cursorY, segW, barH, 'F');

      if (segW >= 16 && seg.rpe > 0) {
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.text(
          `${formatChronoDuration(seg.startMs)} · RPE ${seg.rpe}`,
          barX + segW / 2,
          cursorY + 6.3,
          { align: 'center' }
        );
      } else if (segW >= 9 && seg.rpe > 0) {
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.text(`RPE ${seg.rpe}`, barX + segW / 2, cursorY + 6.3, {
          align: 'center',
        });
      }
      barX += segW;
    });

    cursorY += barH + 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    let lastPdfTickX = -20;
    segments.forEach((seg) => {
      const tx = margin + (seg.startMs / safeTotal) * contentW;
      if (tx - lastPdfTickX < 11 && seg.startMs > 0) return;
      lastPdfTickX = tx;
      doc.text(formatChronoDuration(seg.startMs), tx, cursorY);
    });
    doc.text(formatChronoDuration(totalMs), margin + contentW, cursorY, {
      align: 'right',
    });

    cursorY += 8;

    // 3. COURBE EN ESCALIER RPE / TEMPS
    doc.setTextColor(14, 28, 51);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('2. Courbe d’évolution RPE / Temps', margin, cursorY);
    cursorY += 4;

    const chartX = margin + 8;
    const chartY = cursorY;
    const chartW = contentW - 10;
    const chartH = 44;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.rect(chartX, chartY, chartW, chartH, 'FD');

    [2, 4, 6, 8, 10].forEach((lvl) => {
      const gy = chartY + chartH - (lvl / 10) * chartH;
      doc.setDrawColor(226, 232, 240);
      doc.line(chartX, gy, chartX + chartW, gy);
      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.text(String(lvl), chartX - 2, gy + 2, { align: 'right' });
    });

    segments.forEach((seg) => {
      const sx1 = chartX + (seg.startMs / safeTotal) * chartW;
      const sx2 = chartX + (seg.endMs / safeTotal) * chartW;
      const sy = chartY + chartH - (seg.rpe / 10) * chartH;
      const meta = getRpeMeta(seg.rpe);

      doc.setDrawColor(...meta.rgb);
      doc.setLineWidth(1.1);
      doc.line(sx1, sy, Math.max(sx2, sx1 + 0.6), sy);

      if (seg.rpe > 0) {
        doc.setFillColor(...meta.rgb);
        doc.circle(sx1, sy, 1.1, 'F');
      }
    });
    doc.setLineWidth(0.2);

    for (let i = 0; i <= 4; i++) {
      const tMs = (totalMs * i) / 4;
      const tx = chartX + (chartW * i) / 4;
      const align = i === 0 ? 'left' : i === 4 ? 'right' : 'center';
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(formatChronoDuration(tMs), tx, chartY + chartH + 4, { align });
    }

    cursorY = chartY + chartH + 12;

    // 4. RÉPARTITION PAR ZONES D'ENTRAÎNEMENT (MODÈLE À 3 ZONES)
    doc.setTextColor(14, 28, 51);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(
      '3. Temps cumulé par zone d’entraînement (Modèle à 3 zones)',
      margin,
      cursorY
    );
    cursorY += 4;

    const totalsByZone: Record<string, number> = {
      Z1_TID: 0,
      Z2_TID: 0,
      Z3_TID: 0,
    };
    segments.forEach((seg) => {
      if (seg.rpe <= 0) return;
      const matchedZone = THREE_ZONES_MODEL.find((z) => z.rpes.includes(seg.rpe));
      if (matchedZone) {
        totalsByZone[matchedZone.key] += seg.durationMs;
      }
    });

    const cols = 3;
    const zBoxGap = 3;
    const zBoxW = (contentW - zBoxGap * (cols - 1)) / cols;
    const zBoxH = 16;

    THREE_ZONES_MODEL.forEach((z, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const bx = margin + col * (zBoxW + zBoxGap);
      const by = cursorY + row * (zBoxH + 2);
      const durMs = totalsByZone[z.key] || 0;
      const pct = totalMs > 0 ? Math.round((durMs / totalMs) * 100) : 0;

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.rect(bx, by, zBoxW, zBoxH, 'FD');

      doc.setFillColor(...z.rgb);
      doc.circle(bx + 3, by + 4.2, 1.3, 'F');

      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.text(z.name, bx + 5.8, by + 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(100, 116, 139);
      doc.text(z.subtitle, bx + 3, by + 9.2);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(`${formatChronoDuration(durMs)} (${pct}%)`, bx + 3, by + 14);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(z.rpeRange, bx + zBoxW - 3, by + 14, { align: 'right' });
    });

    const totalRows = Math.ceil(THREE_ZONES_MODEL.length / cols);
    cursorY += totalRows * (zBoxH + 2) + 8;

    // 5. TABLEAU CHRONOLOGIQUE DÉTAILLÉ DES PALIERS
    doc.setTextColor(14, 28, 51);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('4. Chronologie détaillée des paliers RPE', margin, cursorY);
    cursorY += 4;

    const drawTableHeader = (y: number) => {
      doc.setFillColor(238, 242, 247);
      doc.rect(margin, y, contentW, 7.5, 'F');
      doc.setTextColor(20, 38, 68);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text('#', margin + 2, y + 5);
      doc.text('Changement à', margin + 9, y + 5);
      doc.text('Période', margin + 31, y + 5);
      doc.text('Durée', margin + 55, y + 5);
      doc.text('RPE', margin + 70, y + 5);
      doc.text('Zone d’entraînement', margin + 86, y + 5);
      doc.text('Note / Repère', margin + 148, y + 5);
    };

    drawTableHeader(cursorY);
    cursorY += 7.5;

    segments.forEach((seg, idx) => {
      if (cursorY > pageH - 20) {
        doc.addPage();
        cursorY = 18;
        drawTableHeader(cursorY);
        cursorY += 7.5;
      }

      const meta = getRpeMeta(seg.rpe);
      if (idx % 2 === 1) {
        doc.setFillColor(250, 251, 252);
        doc.rect(margin, cursorY, contentW, 7.5, 'F');
      }

      doc.setDrawColor(235, 240, 245);
      doc.line(margin, cursorY + 7.5, margin + contentW, cursorY + 7.5);

      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(seg.isSynthetic ? '—' : String(seg.index), margin + 2, cursorY + 5);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(formatChronoDuration(seg.startMs), margin + 9, cursorY + 5);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(
        `${formatChronoDuration(seg.startMs)} - ${formatChronoDuration(seg.endMs)}`,
        margin + 31,
        cursorY + 5
      );

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(formatChronoDuration(seg.durationMs), margin + 55, cursorY + 5);

      doc.setFillColor(...meta.rgb);
      doc.circle(margin + 71.5, cursorY + 4, 1.4, 'F');
      doc.text(seg.rpe > 0 ? `RPE ${seg.rpe}` : '—', margin + 74, cursorY + 5);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(seg.rpe > 0 ? meta.zone : 'Non défini', margin + 86, cursorY + 5);

      const noteStr = seg.note ? seg.note.slice(0, 22) : '—';
      doc.text(noteStr, margin + 148, cursorY + 5);

      cursorY += 7.5;
    });

    // 6. PAGE ANNEXE : RÉFÉRENTIEL INTÉGRAL DE L'ÉCHELLE RPE (MOT POUR MOT)
    doc.addPage();
    doc.setFillColor(14, 28, 51);
    doc.rect(0, 0, pageW, 24, 'F');
    doc.setFillColor(176, 141, 75);
    doc.rect(0, 23.2, pageW, 0.8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('Échelle RPE', margin, 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(223, 211, 186);
    doc.text("Calibrage détaillé de la perception de l'effort", margin, 18);

    let refY = 30;
    RPE_REFERENCE_LEVELS.forEach((lvl) => {
      const blockH = 26;
      if (refY + blockH > pageH - 18) {
        doc.addPage();
        refY = 16;
      }

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, refY, contentW, blockH, 'FD');

      doc.setFillColor(...lvl.rgb);
      doc.rect(margin, refY, 2.5, blockH, 'F');

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text(
        `${lvl.levelBadge}  —  ${lvl.label}  (${lvl.zone})`,
        margin + 5,
        refY + 5.2
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(51, 65, 85);

      const respLines = doc.splitTextToSize(
        `RESPIRATION : ${lvl.respiration}`,
        contentW - 8
      ) as string[];
      doc.text(respLines[0] || '', margin + 5, refY + 10.5);
      if (respLines[1]) doc.text(respLines[1], margin + 5, refY + 13.8);

      const muscLines = doc.splitTextToSize(
        `RESSENTI MUSCULAIRE : ${lvl.ressentiMusculaire}`,
        contentW - 8
      ) as string[];
      doc.text(muscLines[0] || '', margin + 5, refY + 17.5);

      const talkLines = doc.splitTextToSize(
        `TEST DE LA PAROLE : ${lvl.testParole}`,
        contentW - 8
      ) as string[];
      doc.text(talkLines[0] || '', margin + 5, refY + 21.5);
      if (talkLines[1]) doc.text(talkLines[1], margin + 5, refY + 24.5);

      refY += blockH + 2.2;
    });

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      "Basé sur l'échelle modifiée de Borg (CR10). La perception de l'effort intègre des signaux physiologiques, neuromusculaires et psychologiques.",
      margin,
      pageH - 10
    );

    const safeSlug = titleText
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const filename = `timeline-rpe-${safeSlug || 'test-effort'}.pdf`;
    doc.save(filename);
    return { ok: true, filename };
  } catch (err) {
    console.error('Erreur export PDF :', err);
    return {
      ok: false,
      error: 'Erreur lors de la génération du PDF.',
    };
  }
}
