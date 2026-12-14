import fs from 'node:fs';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableOfContents,
  TableRow,
  TextRun,
  WidthType
} from 'docx';
import { formatCitation, extractCitedKeys } from './bibtexService.js';
import { resolveSafeUploadPath } from './sanitizeService.js';

function inchesToTwip(inches) {
  return Math.round((Number(inches) || 1) * 1440);
}

function resolveImageType(filename) {
  const lower = String(filename || '').toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'jpg';
  if (lower.endsWith('.gif')) return 'gif';
  return 'png';
}

function buildTextRunsFromInlineNodes(nodes = [], citationIndexMap = new Map(), baseFont = 'Times New Roman', baseSizeHalfPt = 22) {
  const runs = [];
  for (const node of nodes) {
    if (node.type === 'text') {
      const marks = new Set((node.marks || []).map((m) => m.type));
      const text = node.text || '';

      // Highlight inline citations like [@key] cleanly as [N] or keep key
      const parts = text.split(/(\[@[a-zA-Z0-9_.:-]+\])/g);
      for (const part of parts) {
        if (!part) continue;
        const citeMatch = part.match(/^\[@([a-zA-Z0-9_.:-]+)\]$/);
        if (citeMatch && citationIndexMap.has(citeMatch[1])) {
          const num = citationIndexMap.get(citeMatch[1]);
          runs.push(
            new TextRun({
              text: `[${num}]`,
              bold: true,
              color: '1D4ED8',
              font: baseFont,
              size: baseSizeHalfPt
            })
          );
        } else {
          runs.push(
            new TextRun({
              text: part,
              bold: marks.has('bold'),
              italics: marks.has('italic'),
              underline: marks.has('underline') ? {} : undefined,
              strike: marks.has('strike'),
              font: marks.has('code') ? 'Consolas' : baseFont,
              size: baseSizeHalfPt,
              shading: marks.has('highlight') ? { fill: 'FEF08A' } : undefined
            })
          );
        }
      }
    } else if (node.type === 'hardBreak') {
      runs.push(new TextRun({ text: '', break: 1 }));
    }
  }
  if (runs.length === 0) {
    runs.push(new TextRun({ text: '', font: baseFont, size: baseSizeHalfPt }));
  }
  return runs;
}

function convertTiptapNodesToDocx({
  nodes = [],
  projectId,
  uploadsRoot,
  citationIndexMap,
  sectionIndex,
  figureCounterRef,
  fontFamily,
  fontSizePt
}) {
  const elements = [];
  const halfPt = (fontSizePt || 11) * 2;

  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue;

    if (node.type === 'heading') {
      const levelNum = node.attrs?.level || 2;
      const headingLevel =
        levelNum === 1
          ? HeadingLevel.HEADING_1
          : levelNum === 2
            ? HeadingLevel.HEADING_2
            : HeadingLevel.HEADING_3;
      elements.push(
        new Paragraph({
          heading: headingLevel,
          spacing: { before: 180, after: 80 },
          children: buildTextRunsFromInlineNodes(node.content, citationIndexMap, fontFamily, halfPt + (4 - Math.min(levelNum, 3)) * 2)
        })
      );
    } else if (node.type === 'paragraph') {
      const alignStr = node.attrs?.textAlign;
      const alignment =
        alignStr === 'center'
          ? AlignmentType.CENTER
          : alignStr === 'right'
            ? AlignmentType.RIGHT
            : alignStr === 'justify'
              ? AlignmentType.JUSTIFIED
              : AlignmentType.LEFT;
      elements.push(
        new Paragraph({
          alignment,
          spacing: { after: 120, line: 276 },
          children: buildTextRunsFromInlineNodes(node.content, citationIndexMap, fontFamily, halfPt)
        })
      );
    } else if (node.type === 'bulletList' || node.type === 'orderedList') {
      const items = node.content || [];
      items.forEach((li, idx) => {
        const innerParas = li.content || [];
        innerParas.forEach((p, pIdx) => {
          const prefix =
            pIdx === 0
              ? node.type === 'orderedList'
                ? `${idx + 1}. `
                : '• '
              : '   ';
          elements.push(
            new Paragraph({
              indent: { left: 420 },
              spacing: { after: 60 },
              children: [
                new TextRun({ text: prefix, bold: true, font: fontFamily, size: halfPt }),
                ...buildTextRunsFromInlineNodes(p.content, citationIndexMap, fontFamily, halfPt)
              ]
            })
          );
        });
      });
    } else if (node.type === 'blockquote') {
      const paras = node.content || [];
      for (const p of paras) {
        elements.push(
          new Paragraph({
            indent: { left: 540 },
            border: {
              left: { style: BorderStyle.SINGLE, size: 12, color: '2563EB' }
            },
            spacing: { before: 80, after: 80 },
            children: buildTextRunsFromInlineNodes(p.content, citationIndexMap, fontFamily, halfPt)
          })
        );
      }
    } else if (node.type === 'codeBlock') {
      const codeText = (node.content || []).map((c) => c.text || '').join('');
      for (const line of codeText.split('\n')) {
        elements.push(
          new Paragraph({
            shading: { fill: 'F1F5F9' },
            spacing: { after: 40 },
            children: [new TextRun({ text: line || ' ', font: 'Consolas', size: 19 })]
          })
        );
      }
    } else if (node.type === 'table') {
      const rows = (node.content || []).map((rowNode) => {
        const cells = (rowNode.content || []).map((cellNode) => {
          const isHeader = cellNode.type === 'tableHeader';
          const cellParas = (cellNode.content || []).map(
            (p) =>
              new Paragraph({
                spacing: { after: 40 },
                children: buildTextRunsFromInlineNodes(
                  p.content,
                  citationIndexMap,
                  fontFamily,
                  halfPt - 2
                )
              })
          );
          return new TableCell({
            shading: isHeader ? { fill: 'DBEAFE' } : undefined,
            children: cellParas.length > 0 ? cellParas : [new Paragraph({ text: '' })]
          });
        });
        return new TableRow({ children: cells });
      });

      if (rows.length > 0) {
        elements.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows
          })
        );
        elements.push(new Paragraph({ spacing: { after: 100 }, text: '' }));
      }
    } else if (node.type === 'image') {
      const src = String(node.attrs?.src || '');
      const caption = node.attrs?.title || node.attrs?.alt || 'Figure';
      const match = src.match(/\/uploads\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9._-]+)$/);
      if (match && uploadsRoot) {
        try {
          const filePath = resolveSafeUploadPath(uploadsRoot, match[1], match[2]);
          if (fs.existsSync(filePath)) {
            const imgBuffer = fs.readFileSync(filePath);
            figureCounterRef.count += 1;
            const figLabel = `Figure ${sectionIndex}.${figureCounterRef.count}: ${caption}`;
            elements.push(
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 140, after: 60 },
                children: [
                  new ImageRun({
                    data: imgBuffer,
                    type: resolveImageType(match[2]),
                    transformation: { width: 420, height: 260 }
                  })
                ]
              })
            );
            elements.push(
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 140 },
                children: [
                  new TextRun({
                    text: figLabel,
                    italics: true,
                    bold: true,
                    font: fontFamily,
                    size: halfPt - 2
                  })
                ]
              })
            );
          }
        } catch {
          // Skip invalid or non-existent image path safely
        }
      }
    }
  }

  return elements;
}

/**
 * Generate a complete Word (.docx) Buffer from project data and its template.
 */
export async function generateDocxBuffer({ project, template, uploadsRoot }) {
  const fontFamily = template.pageSetup?.fontFamily || 'Times New Roman';
  const fontSizePt = template.pageSetup?.fontSizePt || 11;
  const halfPt = fontSizePt * 2;
  const margins = template.pageSetup?.marginsInches || { top: 0.9, bottom: 0.75, left: 0.85, right: 0.85 };

  const headerConfig = project.headerFooter?.header || template.header;
  const footerConfig = project.headerFooter?.footer || template.footer;
  const sectionsList = project.sections || [];
  const citations = project.citations || [];
  const metadata = project.metadata || {};

  // Build ordered citation index map
  const citedKeys = extractCitedKeys(sectionsList);
  const citationIndexMap = new Map();
  const orderedRefs = [];
  for (const key of citedKeys) {
    const found = citations.find((c) => c.key === key);
    if (found) {
      orderedRefs.push(found);
      citationIndexMap.set(key, orderedRefs.length);
    }
  }
  for (const ref of citations) {
    if (!citationIndexMap.has(ref.key)) {
      orderedRefs.push(ref);
      citationIndexMap.set(ref.key, orderedRefs.length);
    }
  }

  // Running Header
  const headerChildren = [];
  if (headerConfig?.enabled) {
    if (headerConfig.title) {
      headerChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: headerConfig.title,
              bold: true,
              font: fontFamily,
              size: 26
            })
          ]
        })
      );
    }
    for (const sub of headerConfig.subtitles || []) {
      headerChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: sub, font: fontFamily, size: 18 })]
        })
      );
    }
    if (headerConfig.department) {
      headerChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          border: headerConfig.showDivider
            ? { bottom: { style: BorderStyle.SINGLE, size: 6, color: '1E293B' } }
            : undefined,
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: headerConfig.department,
              bold: true,
              font: fontFamily,
              size: 20
            })
          ]
        })
      );
    }
  }

  // Running Footer
  const footerChildren = [];
  if (footerConfig?.enabled) {
    const runs = [];
    if (footerConfig.leftText) {
      runs.push(
        new TextRun({
          text: `${footerConfig.leftText}    |    `,
          font: fontFamily,
          size: 18,
          color: '475569'
        })
      );
    }
    if (footerConfig.showPageNumbers !== false) {
      runs.push(new TextRun({ text: 'Page ', font: fontFamily, size: 18, color: '475569' }));
      runs.push(new TextRun({ children: [PageNumber.CURRENT], font: fontFamily, size: 18, color: '475569' }));
      runs.push(new TextRun({ text: ' of ', font: fontFamily, size: 18, color: '475569' }));
      runs.push(new TextRun({ children: [PageNumber.TOTAL_PAGES], font: fontFamily, size: 18, color: '475569' }));
    }
    footerChildren.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' } },
        children: runs
      })
    );
  }

  const bodyChildren = [];

  // 1. COVER PAGE
  bodyChildren.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 600, after: 500 },
      children: [
        new TextRun({
          text: template.coverPage?.documentTitle || project.title,
          bold: true,
          font: fontFamily,
          size: 36
        })
      ]
    })
  );

  for (const field of template.coverPage?.fields || []) {
    const val = metadata[field.key] ?? field.defaultValue ?? '';
    if (!val && !field.required) continue;
    const lines = String(val).split('\n');
    bodyChildren.push(
      new Paragraph({
        spacing: { after: 180, line: 276 },
        children: [
          new TextRun({
            text: `${field.label}: `,
            bold: true,
            font: fontFamily,
            size: halfPt + 2
          }),
          new TextRun({
            text: lines[0] || '',
            font: fontFamily,
            size: halfPt + 2
          }),
          ...lines.slice(1).map(
            (l) =>
              new TextRun({
                text: `   ${l}`,
                break: 1,
                font: fontFamily,
                size: halfPt + 2
              })
          )
        ]
      })
    );
  }

  if (template.coverPage?.badgeText) {
    bodyChildren.push(
      new Paragraph({
        spacing: { before: 300 },
        children: [
          new TextRun({
            text: `[ ${template.coverPage.badgeText} ]`,
            bold: true,
            color: 'B91C1C',
            font: fontFamily,
            size: halfPt
          })
        ]
      })
    );
  }

  bodyChildren.push(new Paragraph({ children: [new PageBreak()] }));

  // 2. INDEX / TABLE OF CONTENTS PAGE
  if (template.toc?.enabled !== false) {
    bodyChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 240 },
        children: [
          new TextRun({
            text: template.toc?.title || 'INDEX',
            bold: true,
            font: fontFamily,
            size: 28
          })
        ]
      })
    );

    if (template.toc?.style === 'index_table' || template.toc?.style === 'both') {
      const cols = template.toc?.columns || ['SL.NO', 'EXPERIMENTS'];
      const indexRows = [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 18, type: WidthType.PERCENTAGE },
              shading: { fill: 'F1F5F9' },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: cols[0] || 'SL.NO', bold: true, font: fontFamily, size: halfPt })]
                })
              ]
            }),
            new TableCell({
              width: { size: 82, type: WidthType.PERCENTAGE },
              shading: { fill: 'F1F5F9' },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: cols[1] || 'SECTIONS', bold: true, font: fontFamily, size: halfPt })]
                })
              ]
            })
          ]
        }),
        ...sectionsList.map(
          (sec, idx) =>
            new TableRow({
              children: [
                new TableCell({
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [new TextRun({ text: String(idx + 1), bold: true, font: fontFamily, size: halfPt })]
                    })
                  ]
                }),
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: sec.title || `Section ${idx + 1}`, bold: true, font: fontFamily, size: halfPt })]
                    })
                  ]
                })
              ]
            })
        )
      ];

      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: indexRows
        })
      );
      bodyChildren.push(new Paragraph({ spacing: { after: 240 }, text: '' }));
    }

    if (template.toc?.style === 'word_toc' || template.toc?.style === 'both') {
      bodyChildren.push(
        new TableOfContents('Table of Contents', {
          hyperlink: true,
          headingStyleRange: '1-3'
        })
      );
    }

    bodyChildren.push(new Paragraph({ children: [new PageBreak()] }));
  }

  // 3. EXPERIMENT / REPORT SECTIONS
  const prefix = template.sectionSchema?.itemPrefix || 'Section';
  const useNumbering = template.sectionSchema?.numberingStyle !== 'none';

  sectionsList.forEach((sec, idx) => {
    const secNumber = idx + 1;
    const headingText = useNumbering
      ? `${prefix} ${secNumber}: ${sec.title}`
      : sec.title;

    bodyChildren.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 120, after: 180 },
        children: [
          new TextRun({
            text: headingText,
            bold: true,
            underline: {},
            font: fontFamily,
            size: 26
          })
        ]
      })
    );

    const figureCounterRef = { count: 0 };
    const docNodes = sec.content?.content || [];
    const converted = convertTiptapNodesToDocx({
      nodes: docNodes,
      projectId: project.id,
      uploadsRoot,
      citationIndexMap,
      sectionIndex: secNumber,
      figureCounterRef,
      fontFamily,
      fontSizePt
    });

    if (converted.length > 0) {
      bodyChildren.push(...converted);
    } else if (sec.plainText) {
      bodyChildren.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [new TextRun({ text: sec.plainText, font: fontFamily, size: halfPt })]
        })
      );
    }

    if (idx < sectionsList.length - 1) {
      bodyChildren.push(new Paragraph({ children: [new PageBreak()] }));
    }
  });

  // 4. REFERENCES / BIBLIOGRAPHY SECTION
  if (orderedRefs.length > 0) {
    bodyChildren.push(new Paragraph({ children: [new PageBreak()] }));
    bodyChildren.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 180 },
        children: [
          new TextRun({
            text: 'REFERENCES',
            bold: true,
            underline: {},
            font: fontFamily,
            size: 26
          })
        ]
      })
    );

    orderedRefs.forEach((ref, idx) => {
      bodyChildren.push(
        new Paragraph({
          spacing: { after: 120, line: 276 },
          indent: { left: 360, hanging: 360 },
          children: [
            new TextRun({
              text: formatCitation(ref, 'IEEE', idx + 1),
              font: fontFamily,
              size: halfPt
            })
          ]
        })
      );
    });
  }

  // 5. SIGN-OFF PAGE
  if (template.signOff?.enabled) {
    bodyChildren.push(new Paragraph({ children: [new PageBreak()] }));
    const leftDetails =
      metadata[template.signOff.leftDetailsKey] ||
      template.signOff.leftLabel ||
      'Faculty Incharge';
    const rightDetails = template.signOff.rightDetails || '';

    bodyChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                borders: {
                  top: { style: BorderStyle.NONE },
                  bottom: { style: BorderStyle.NONE },
                  left: { style: BorderStyle.NONE },
                  right: { style: BorderStyle.NONE }
                },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: template.signOff.leftLabel || 'Faculty Incharge',
                        bold: true,
                        font: fontFamily,
                        size: halfPt
                      })
                    ]
                  }),
                  ...String(leftDetails)
                    .split('\n')
                    .map(
                      (line) =>
                        new Paragraph({
                          children: [new TextRun({ text: line, font: fontFamily, size: halfPt })]
                        })
                    )
                ]
              }),
              new TableCell({
                borders: {
                  top: { style: BorderStyle.NONE },
                  bottom: { style: BorderStyle.NONE },
                  left: { style: BorderStyle.NONE },
                  right: { style: BorderStyle.NONE }
                },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({
                        text: template.signOff.rightLabel || 'HOD',
                        bold: true,
                        font: fontFamily,
                        size: halfPt
                      })
                    ]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [new TextRun({ text: rightDetails, font: fontFamily, size: halfPt })]
                  })
                ]
              })
            ]
          })
        ]
      })
    );
  }

  const doc = new Document({
    features: {
      updateFields: true
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: inchesToTwip(margins.top),
              bottom: inchesToTwip(margins.bottom),
              left: inchesToTwip(margins.left),
              right: inchesToTwip(margins.right)
            }
          }
        },
        headers: headerChildren.length > 0 ? { default: new Header({ children: headerChildren }) } : undefined,
        footers: footerChildren.length > 0 ? { default: new Footer({ children: footerChildren }) } : undefined,
        children: bodyChildren
      }
    ]
  });

  return Packer.toBuffer(doc);
}
