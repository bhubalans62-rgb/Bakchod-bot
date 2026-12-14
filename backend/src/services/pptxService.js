import fs from 'node:fs';
import PptxGenJS from 'pptxgenjs';
import { extractPlainTextFromTiptap, formatCitation } from './bibtexService.js';
import { resolveSafeUploadPath } from './sanitizeService.js';

export const PPT_THEMES = {
  'gat-classic': {
    name: 'GAT Classic Maroon & Gold',
    bg: 'FFFFFF',
    coverBg: '1E293B',
    primary: '991B1B',
    accent: 'D97706',
    text: '1E293B',
    muted: '64748B',
    cardBg: 'F8FAFC'
  },
  'academic-navy': {
    name: 'Academic Navy & Cyan',
    bg: 'F8FAFC',
    coverBg: '0F172A',
    primary: '1D4ED8',
    accent: '0284C7',
    text: '0F172A',
    muted: '475569',
    cardBg: 'FFFFFF'
  },
  'minimal-slate': {
    name: 'Minimal Slate Monochrome',
    bg: 'FFFFFF',
    coverBg: '18181B',
    primary: '27272A',
    accent: '059669',
    text: '18181B',
    muted: '52525B',
    cardBg: 'F4F4F5'
  }
};

function extractTablesFromTiptap(node, tables = []) {
  if (!node || typeof node !== 'object') return tables;
  if (node.type === 'table') {
    const parsedRows = (node.content || []).map((row) =>
      (row.content || []).map((cell) => extractPlainTextFromTiptap(cell))
    );
    if (parsedRows.length > 0) tables.push(parsedRows);
    return tables;
  }
  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      extractTablesFromTiptap(child, tables);
    }
  }
  return tables;
}

function extractImagesFromTiptap(node, images = []) {
  if (!node || typeof node !== 'object') return images;
  if (node.type === 'image' && node.attrs?.src) {
    images.push({
      src: String(node.attrs.src),
      caption: node.attrs.title || node.attrs.alt || 'Figure'
    });
  }
  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      extractImagesFromTiptap(child, images);
    }
  }
  return images;
}

function extractBulletPoints(section) {
  const nodes = section.content?.content || [];
  const bullets = [];
  for (const n of nodes) {
    if (n.type === 'paragraph' || n.type === 'heading') {
      const txt = extractPlainTextFromTiptap(n).trim();
      if (txt) bullets.push(txt);
    } else if (n.type === 'bulletList' || n.type === 'orderedList') {
      for (const li of n.content || []) {
        const txt = extractPlainTextFromTiptap(li).trim();
        if (txt) bullets.push(txt);
      }
    }
  }
  if (bullets.length === 0 && section.plainText) {
    bullets.push(section.plainText);
  }
  return bullets;
}

/**
 * Attempt to turn a 2+ column table with numeric values into PptxGenJS chart data.
 */
function buildChartSeriesFromTable(tableRows) {
  if (!Array.isArray(tableRows) || tableRows.length < 2) return null;
  const headers = tableRows[0];
  if (headers.length < 2) return null;

  const dataRows = tableRows.slice(1);
  const labels = dataRows.map((r, idx) => r[0] || `Row ${idx + 1}`);
  const numericColIndices = [];

  for (let col = 1; col < headers.length; col += 1) {
    const vals = dataRows.map((r) => Number.parseFloat(String(r[col] || '').replace(/[^0-9.-]/g, '')));
    if (vals.every((v) => Number.isFinite(v))) {
      numericColIndices.push({ col, name: headers[col] || `Series ${col}`, values: vals });
    }
  }

  if (numericColIndices.length === 0) return null;
  return numericColIndices.map((s) => ({
    name: s.name,
    labels,
    values: s.values
  }));
}

/**
 * Generate a PowerPoint (.pptx) Buffer from project data, template, and theme.
 */
export async function generatePptxBuffer({ project, template, uploadsRoot, themeId }) {
  const activeThemeId = themeId || project.slidesConfig?.theme || template.pptThemeDefault || 'gat-classic';
  const theme = PPT_THEMES[activeThemeId] || PPT_THEMES['gat-classic'];
  const pptx = new PptxGenJS();

  pptx.layout = 'LAYOUT_16x9';
  pptx.title = project.title;
  pptx.author = project.metadata?.studentName || project.metadata?.authors || 'Academic Author';

  const institutionTitle = template.header?.title || template.institution || 'Academic Institution';

  pptx.defineSlideMaster({
    title: 'ACADEMIC_MASTER',
    background: { color: theme.bg },
    objects: [
      { rect: { x: 0, y: 0, w: 10, h: 0.55, fill: { color: theme.primary } } },
      {
        text: {
          text: institutionTitle,
          options: { x: 0.4, y: 0.1, w: 7, h: 0.35, color: 'FFFFFF', fontSize: 12, bold: true }
        }
      },
      { rect: { x: 0, y: 5.3, w: 10, h: 0.32, fill: { color: theme.cardBg } } },
      {
        text: {
          text: project.title,
          options: { x: 0.4, y: 5.33, w: 7, h: 0.25, color: theme.muted, fontSize: 9 }
        }
      }
    ],
    slideNumber: { x: 9.1, y: 5.33, w: 0.6, h: 0.25, color: theme.muted, fontSize: 9 }
  });

  // 1. COVER SLIDE
  const cover = pptx.addSlide();
  cover.background = { color: theme.coverBg };
  cover.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.25, h: 5.625, fill: { color: theme.accent } });
  cover.addText(institutionTitle, {
    x: 0.7,
    y: 0.6,
    w: 8.6,
    h: 0.4,
    fontSize: 14,
    bold: true,
    color: theme.accent
  });
  cover.addText(project.title || template.coverPage?.documentTitle, {
    x: 0.7,
    y: 1.25,
    w: 8.6,
    h: 1.1,
    fontSize: 30,
    bold: true,
    color: 'FFFFFF'
  });

  const metaLines = (template.coverPage?.fields || [])
    .slice(0, 6)
    .map((f) => {
      const val = project.metadata?.[f.key] ?? f.defaultValue ?? '';
      return val ? `${f.label}: ${String(val).replace(/\n/g, ', ')}` : null;
    })
    .filter(Boolean);

  if (metaLines.length > 0) {
    cover.addText(metaLines.join('\n'), {
      x: 0.7,
      y: 2.7,
      w: 8.5,
      h: 2.2,
      fontSize: 14,
      color: 'E2E8F0',
      lineSpacingMultiple: 1.35
    });
  }

  // 2. INDEX / AGENDA SLIDE
  const sections = project.sections || [];
  const agenda = pptx.addSlide({ masterName: 'ACADEMIC_MASTER' });
  agenda.addText(template.toc?.title || 'AGENDA / INDEX', {
    x: 0.5,
    y: 0.75,
    w: 9,
    h: 0.5,
    fontSize: 22,
    bold: true,
    color: theme.primary
  });
  const agendaRows = [
    [{ text: 'No.', options: { bold: true, fill: theme.primary, color: 'FFFFFF' } }, { text: 'Topic / Experiment', options: { bold: true, fill: theme.primary, color: 'FFFFFF' } }],
    ...sections.slice(0, 11).map((s, i) => [
      { text: String(i + 1), options: { align: 'center' } },
      { text: s.title || `Section ${i + 1}` }
    ])
  ];
  agenda.addTable(agendaRows, {
    x: 0.6,
    y: 1.35,
    w: 8.8,
    colW: [1.0, 7.8],
    border: { pt: 0.5, color: 'CBD5E1' },
    fontSize: 12,
    color: theme.text
  });

  // 3. SECTION SLIDES
  const prefix = template.sectionSchema?.itemPrefix || 'Section';
  for (let i = 0; i < sections.length; i += 1) {
    const sec = sections[i];
    const secTitle = `${prefix} ${i + 1}: ${sec.title}`;
    const bullets = extractBulletPoints(sec);
    const tables = extractTablesFromTiptap(sec.content);
    const images = extractImagesFromTiptap(sec.content);

    // Primary text slide
    const slide = pptx.addSlide({ masterName: 'ACADEMIC_MASTER' });
    slide.addText(secTitle, {
      x: 0.5,
      y: 0.75,
      w: 9,
      h: 0.5,
      fontSize: 20,
      bold: true,
      color: theme.primary
    });

    const slideBullets = bullets.slice(0, 7).map((b) => ({
      text: b.length > 210 ? `${b.slice(0, 207)}...` : b,
      options: { bullet: true, breakLine: true }
    }));

    if (slideBullets.length > 0) {
      slide.addText(slideBullets, {
        x: 0.6,
        y: 1.4,
        w: images.length > 0 ? 5.1 : 8.8,
        h: 3.6,
        fontSize: 13,
        color: theme.text,
        valign: 'top',
        lineSpacingMultiple: 1.25
      });
    }

    // Embed first image on the right side if available
    if (images.length > 0 && uploadsRoot) {
      const firstImg = images[0];
      const match = firstImg.src.match(/\/uploads\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9._-]+)$/);
      if (match) {
        try {
          const imgPath = resolveSafeUploadPath(uploadsRoot, match[1], match[2]);
          if (fs.existsSync(imgPath)) {
            slide.addImage({
              path: imgPath,
              x: 5.9,
              y: 1.45,
              w: 3.6,
              h: 2.8
            });
            slide.addText(firstImg.caption, {
              x: 5.9,
              y: 4.3,
              w: 3.6,
              h: 0.4,
              fontSize: 10,
              italic: true,
              align: 'center',
              color: theme.muted
            });
          }
        } catch {
          // ignore missing/invalid image safely
        }
      }
    }

    // Data Table & Chart slide if section has tables
    if (tables.length > 0) {
      const firstTable = tables[0];
      const dataSlide = pptx.addSlide({ masterName: 'ACADEMIC_MASTER' });
      dataSlide.addText(`${secTitle} — Data & Observations`, {
        x: 0.5,
        y: 0.75,
        w: 9,
        h: 0.5,
        fontSize: 18,
        bold: true,
        color: theme.primary
      });

      const chartSeries = buildChartSeriesFromTable(firstTable);
      const formattedRows = firstTable.slice(0, 9).map((row, rIdx) =>
        row.map((cell) => ({
          text: String(cell || ''),
          options: rIdx === 0 ? { bold: true, fill: theme.primary, color: 'FFFFFF' } : {}
        }))
      );

      dataSlide.addTable(formattedRows, {
        x: 0.5,
        y: 1.4,
        w: chartSeries ? 4.3 : 9.0,
        border: { pt: 0.5, color: 'CBD5E1' },
        fontSize: 10,
        color: theme.text
      });

      if (chartSeries) {
        dataSlide.addChart(pptx.ChartType.line, chartSeries, {
          x: 5.0,
          y: 1.4,
          w: 4.5,
          h: 3.4,
          showLegend: true,
          legendPos: 'b',
          showTitle: true,
          title: `${sec.title} Plot`,
          lineSize: 2
        });
      }
    }
  }

  // 4. REFERENCES SLIDE
  const citations = project.citations || [];
  if (citations.length > 0) {
    const refSlide = pptx.addSlide({ masterName: 'ACADEMIC_MASTER' });
    refSlide.addText('REFERENCES', {
      x: 0.5,
      y: 0.75,
      w: 9,
      h: 0.5,
      fontSize: 22,
      bold: true,
      color: theme.primary
    });
    const refItems = citations.slice(0, 8).map((c, idx) => ({
      text: formatCitation(c, 'IEEE', idx + 1),
      options: { breakLine: true }
    }));
    refSlide.addText(refItems, {
      x: 0.6,
      y: 1.4,
      w: 8.8,
      h: 3.7,
      fontSize: 11,
      color: theme.text,
      valign: 'top',
      lineSpacingMultiple: 1.3
    });
  }

  return pptx.write({ outputType: 'nodebuffer' });
}
