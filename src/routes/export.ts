import { Router, Request, Response } from 'express';
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, AlignmentType, BorderStyle, HeadingLevel, PageBreak,
  Header, Footer, ShadingType, VerticalAlign, TableLayoutType,
  convertInchesToTwip,
} from 'docx';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { query } from '../db/pool';

const router = Router();
const WAT_OFFSET = '+01:00';

function cap(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}
function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + ' WAT';
}
function sevColor(sev: string): string {
  return sev === 'critical' ? 'DC2626' : sev === 'high' ? 'EA580C' : sev === 'medium' ? 'D97706' : '16A34A';
}

// ── DOCX Builder Helpers ─────────────────────────────────────────────────────

function heading(text: string, level: typeof HeadingLevel[keyof typeof HeadingLevel] = HeadingLevel.HEADING_1): Paragraph {
  return new Paragraph({ heading: level, spacing: { before: 240, after: 120 }, children: [new TextRun({ text, bold: true, color: '1E293B' })] });
}

function bodyPara(text: string): Paragraph {
  return new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text, size: 20, color: '374151' })] });
}

function bulletPara(text: string): Paragraph {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 80 },
    children: [new TextRun({ text, size: 20, color: '374151' })],
  });
}

function statPara(label: string, value: string): Paragraph {
  return new Paragraph({
    spacing: { after: 60 },
    children: [
      new TextRun({ text: `${label}:  `, size: 19, color: '6B7280' }),
      new TextRun({ text: value, size: 19, bold: true, color: '111827' }),
    ],
  });
}

function makeTable(headers: string[], rows: string[][]): Table {
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(h => new TableCell({
      shading: { type: ShadingType.SOLID, color: '1E293B' },
      verticalAlign: VerticalAlign.CENTER,
      children: [new Paragraph({ spacing: { before: 60, after: 60 }, children: [new TextRun({ text: h, bold: true, color: 'FFFFFF', size: 18 })] })],
    })),
  });

  const dataRows = rows.map((row, idx) => new TableRow({
    children: row.map(cell => new TableCell({
      shading: idx % 2 === 0 ? { type: ShadingType.SOLID, color: 'F8FAFC' } : undefined,
      verticalAlign: VerticalAlign.CENTER,
      children: [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: cell, size: 18, color: '374151' })] })],
    })),
  }));

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [headerRow, ...dataRows],
  });
}

function incidentBlock(inc: { title: string; summary: string; category: string; severity: string; state: string; lga: string; occurred_at: string; fatalities: number; injuries: number; source_name: string; confidence_score: number; corroboration_count: number; is_verified: boolean }): Paragraph[] {
  const meta: string[] = [fmtDateTime(inc.occurred_at)];
  if (inc.fatalities > 0) meta.push(`${inc.fatalities} killed`);
  if (inc.injuries > 0) meta.push(`${inc.injuries} injured`);
  if (inc.source_name) meta.push(`Source: ${inc.source_name}`);
  if (inc.is_verified) meta.push(`Verified (${inc.corroboration_count} sources)`);
  else meta.push(`Confidence: ${Math.round(inc.confidence_score * 100)}%`);

  return [
    new Paragraph({
      spacing: { before: 200, after: 40 },
      children: [
        new TextRun({ text: `${inc.severity.toUpperCase()}`, bold: true, size: 16, color: sevColor(inc.severity) }),
        new TextRun({ text: `  |  ${cap(inc.category)}  |  ${inc.state}${inc.lga ? ', ' + inc.lga : ''}`, size: 16, color: '6B7280' }),
      ],
    }),
    new Paragraph({
      spacing: { after: 40 },
      children: [new TextRun({ text: inc.title, bold: true, size: 21, color: '111827' })],
    }),
    ...(inc.summary ? [new Paragraph({
      spacing: { after: 40 },
      children: [new TextRun({ text: inc.summary, size: 19, color: '4B5563' })],
    })] : []),
    new Paragraph({
      spacing: { after: 80 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' } },
      children: [new TextRun({ text: meta.join('  •  '), size: 15, color: '94A3B8' })],
    }),
  ];
}

// ── Main Route ───────────────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response) => {
  try {
    const dateFrom = (req.query.dateFrom as string) || new Date(Date.now() - 7 * 86_400_000).toISOString().split('T')[0];
    const dateTo = (req.query.dateTo as string) || new Date().toISOString().split('T')[0];
    const format = (req.query.format as string) || 'pdf';

    const startTs = `${dateFrom}T00:00:00${WAT_OFFSET}`;
    const endTs = `${dateTo}T23:59:59${WAT_OFFSET}`;

    const incidents = await query<{
      id: string; title: string; summary: string; category: string; severity: string;
      state: string; lga: string; address: string; occurred_at: string;
      fatalities: number; injuries: number; source_name: string; confidence_score: number;
      corroboration_count: number; is_verified: boolean;
    }>(`
      SELECT id, title, summary, category, severity, state, lga, address,
             occurred_at, fatalities, injuries, source_name, confidence_score,
             corroboration_count, is_verified
      FROM incidents
      WHERE occurred_at >= $1::timestamptz AND occurred_at <= $2::timestamptz
      ORDER BY
        CASE severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
        occurred_at DESC
    `, [startTs, endTs]);

    // ── Analytics ────────────────────────────────────────────────────
    const total = incidents.length;
    const totalKIA = incidents.reduce((s, i) => s + (i.fatalities ?? 0), 0);
    const totalWIA = incidents.reduce((s, i) => s + (i.injuries ?? 0), 0);
    const verified = incidents.filter(i => i.is_verified).length;
    const statesAffected = [...new Set(incidents.map(i => i.state))];

    const byState: Record<string, { count: number; kia: number; wia: number }> = {};
    for (const i of incidents) {
      if (!byState[i.state]) byState[i.state] = { count: 0, kia: 0, wia: 0 };
      byState[i.state].count++;
      byState[i.state].kia += i.fatalities ?? 0;
      byState[i.state].wia += i.injuries ?? 0;
    }
    const hotspots = Object.entries(byState).sort(([, a], [, b]) => b.count - a.count).slice(0, 10);

    const byCat: Record<string, number> = {};
    for (const i of incidents) byCat[i.category] = (byCat[i.category] ?? 0) + 1;
    const catBreakdown = Object.entries(byCat).sort(([, a], [, b]) => b - a);

    const bySev = { critical: 0, high: 0, medium: 0, low: 0 } as Record<string, number>;
    for (const i of incidents) bySev[i.severity] = (bySev[i.severity] ?? 0) + 1;

    const threatLevel = bySev.critical > 5 ? 'EXTREME' : bySev.critical > 2 ? 'HIGH' : bySev.critical > 0 ? 'ELEVATED' : 'GUARDED';

    // ── Build DOCX ───────────────────────────────────────────────────
    const reportId = `TWR-${Date.now().toString(36).toUpperCase()}`;

    const doc = new Document({
      styles: {
        default: {
          document: { run: { font: 'Calibri', size: 20 } },
        },
      },
      sections: [
        // ═══ SECTION 1: EXECUTIVE OVERVIEW ═══
        {
          headers: {
            default: new Header({
              children: [new Paragraph({
                spacing: { after: 100 },
                border: { bottom: { style: BorderStyle.SINGLE, size: 2, color: '1E293B' } },
                children: [
                  new TextRun({ text: 'THE WATCHMAN', bold: true, size: 24, color: '1E293B' }),
                  new TextRun({ text: '   |   Nigeria Security Intelligence Report', size: 16, color: '6B7280' }),
                ],
              })],
            }),
          },
          footers: {
            default: new Footer({
              children: [new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: `${reportId}  |  OSINT — For Authorised Use  |  thewatchman.duckdns.org`, size: 14, color: '94A3B8' })],
              })],
            }),
          },
          children: [
            // Report metadata
            new Paragraph({
              spacing: { after: 40 },
              children: [
                new TextRun({ text: `Report Period: `, size: 18, color: '6B7280' }),
                new TextRun({ text: `${fmtDate(dateFrom + 'T00:00:00')} — ${fmtDate(dateTo + 'T00:00:00')}`, size: 18, bold: true, color: '1E293B' }),
              ],
            }),
            new Paragraph({
              spacing: { after: 200 },
              children: [
                new TextRun({ text: `Generated: ${new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} WAT  |  Sources: 170+ News Outlets`, size: 16, color: '94A3B8' }),
              ],
            }),

            // Threat Level
            new Paragraph({
              spacing: { before: 100, after: 200 },
              shading: { type: ShadingType.SOLID, color: 'F8FAFC' },
              children: [
                new TextRun({ text: '  THREAT LEVEL:  ', size: 18, color: '6B7280' }),
                new TextRun({ text: threatLevel, bold: true, size: 28, color: sevColor(threatLevel === 'EXTREME' ? 'critical' : threatLevel === 'HIGH' ? 'high' : threatLevel === 'ELEVATED' ? 'medium' : 'low') }),
                new TextRun({ text: `     ${total} incidents  |  ${totalKIA} KIA  |  ${totalWIA} WIA  |  ${statesAffected.length} states`, size: 18, color: '6B7280' }),
              ],
            }),

            // Executive Summary
            heading('EXECUTIVE SUMMARY', HeadingLevel.HEADING_2),
            bodyPara(
              `During the reporting period (${fmtDate(dateFrom + 'T00:00:00')} to ${fmtDate(dateTo + 'T00:00:00')}), The Watchman Intelligence Engine recorded ${total} security incidents across ${statesAffected.length} Nigerian states` +
              (totalKIA > 0 || totalWIA > 0 ? `, resulting in ${totalKIA} fatalities and ${totalWIA} injuries` : '') +
              `. The overall security situation is assessed as ${threatLevel}.` +
              (hotspots.length > 0 ? ` ${hotspots[0][0]} State was the most affected with ${hotspots[0][1].count} recorded incidents${hotspots[0][1].kia > 0 ? ` and ${hotspots[0][1].kia} fatalities` : ''}.` : '') +
              (catBreakdown.length > 0 ? ` The predominant incident type was ${cap(catBreakdown[0][0])} (${catBreakdown[0][1]} cases, ${Math.round((catBreakdown[0][1] / total) * 100)}% of total).` : '')
            ),

            // Key Statistics
            heading('KEY STATISTICS', HeadingLevel.HEADING_2),
            statPara('Total Incidents', total.toString()),
            statPara('Fatalities (KIA)', totalKIA.toString()),
            statPara('Injuries (WIA)', totalWIA.toString()),
            statPara('States Affected', statesAffected.length.toString()),
            statPara('Verified by Multiple Sources', `${verified} (${total > 0 ? Math.round((verified / total) * 100) : 0}%)`),
            statPara('Critical Severity', bySev.critical.toString()),
            statPara('High Severity', bySev.high.toString()),
            statPara('Medium / Low', `${bySev.medium} / ${bySev.low}`),

            // Typology
            heading('INCIDENT TYPOLOGY', HeadingLevel.HEADING_2),
            ...catBreakdown.map(([cat, count]) => {
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return bulletPara(`${cap(cat)}: ${count} incidents (${pct}%)`);
            }),
          ],
        },

        // ═══ SECTION 2: GEOGRAPHIC + RECOMMENDATIONS ═══
        {
          children: [
            heading('GEOGRAPHIC ANALYSIS — TOP AFFECTED STATES', HeadingLevel.HEADING_2),
            makeTable(
              ['State', 'Incidents', 'Fatalities', 'Injuries'],
              hotspots.map(([state, data]) => [state, String(data.count), String(data.kia), String(data.wia)])
            ),

            heading('THREAT ASSESSMENT', HeadingLevel.HEADING_2),
            bodyPara('The security environment in Nigeria during this period is characterised by:'),
            ...(byCat['terrorism'] > 0 ? [bulletPara(`Active insurgency: ${byCat['terrorism']} terrorism-related incidents, primarily in North-East Nigeria. ISWAP and affiliated groups continue to pose a significant threat.`)] : []),
            ...(byCat['kidnapping'] > 0 ? [bulletPara(`Kidnapping-for-ransom: ${byCat['kidnapping']} abduction cases. This remains pervasive across multiple geopolitical zones.`)] : []),
            ...(byCat['robbery'] > 0 ? [bulletPara(`Armed robbery: ${byCat['robbery']} incidents in urban and peri-urban areas.`)] : []),
            ...(byCat['cult_violence'] > 0 ? [bulletPara(`Cult/gang violence: ${byCat['cult_violence']} incidents.`)] : []),
            ...(byCat['shooting'] > 0 ? [bulletPara(`Gun violence: ${byCat['shooting']} shooting incidents.`)] : []),
            ...(byCat['communal_violence'] > 0 ? [bulletPara(`Communal violence: ${byCat['communal_violence']} ethnic/religious clashes.`)] : []),

            heading('STRATEGIC RECOMMENDATIONS', HeadingLevel.HEADING_2),
            ...(hotspots.length > 0 ? [bulletPara(`Exercise heightened vigilance in ${hotspots.slice(0, 3).map(([s]) => s).join(', ')} — highest concentration of incidents.`)] : []),
            ...(byCat['terrorism'] > 0 ? [bulletPara('Defer non-essential travel to North-East conflict zones. Maintain awareness of IED threats.')] : []),
            ...(byCat['kidnapping'] > 0 ? [bulletPara('Minimise road travel after dark in kidnapping-prone corridors. Avoid predictable patterns.')] : []),
            bulletPara('Review security protocols and ensure emergency communication channels.'),
            bulletPara('Monitor The Watchman real-time dashboard for developing situations.'),
          ],
        },

        // ═══ SECTION 3: DETAILED INCIDENT LOG ═══
        {
          children: [
            heading('DETAILED INCIDENT LOG', HeadingLevel.HEADING_2),
            bodyPara(`${total} incidents  |  Ordered by severity then date`),
            ...incidents.slice(0, 80).flatMap(inc => incidentBlock(inc)),
            ...(incidents.length > 80 ? [bodyPara(`[${incidents.length - 80} additional incidents available via The Watchman API]`)] : []),
          ],
        },
      ],
    });

    // Generate DOCX buffer
    const docxBuffer = await Packer.toBuffer(doc);

    if (format === 'docx') {
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="The_Watchman_Report_${dateFrom}_${dateTo}.docx"`);
      res.send(docxBuffer);
      return;
    }

    // Convert DOCX → PDF using Word COM on Windows or LibreOffice on Linux
    const tmpDir = os.tmpdir();
    const filename = `watchman_report_${Date.now()}`;
    const docxPath = path.join(tmpDir, `${filename}.docx`);
    const pdfPath = path.join(tmpDir, `${filename}.pdf`);

    fs.writeFileSync(docxPath, docxBuffer);

    try {
      if (os.platform() === 'win32') {
        const ps = `
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$doc = $word.Documents.Open('${docxPath.replace(/\\/g, '\\\\')}')
$doc.SaveAs([ref]'${pdfPath.replace(/\\/g, '\\\\')}', [ref]17)
$doc.Close()
$word.Quit()
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($word) | Out-Null
`;
        execSync(`powershell -NoProfile -Command "${ps.replace(/\n/g, ' ')}"`, { timeout: 45000, stdio: 'pipe' });
      } else {
        execSync(`libreoffice --headless --convert-to pdf --outdir "${tmpDir}" "${docxPath}"`, { timeout: 30000, stdio: 'pipe' });
      }

      if (!fs.existsSync(pdfPath)) throw new Error('PDF conversion failed');

      const pdfBuffer = fs.readFileSync(pdfPath);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="The_Watchman_Report_${dateFrom}_${dateTo}.pdf"`);
      res.send(pdfBuffer);
    } finally {
      try { fs.unlinkSync(docxPath); } catch {}
      try { fs.unlinkSync(pdfPath); } catch {}
    }
  } catch (err) {
    console.error('[PDF] Export error:', err);
    res.status(500).json({ success: false, error: 'Failed to generate report' });
  }
});

export default router;
