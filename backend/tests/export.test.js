import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import JSZip from 'jszip';
import { generateDocxBuffer } from '../src/services/docxService.js';
import { generatePptxBuffer } from '../src/services/pptxService.js';

// 1x1 valid PNG pixel
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

const TEMPLATE = {
  id: 'gat-virtual-lab',
  name: 'Virtual Lab Assignment',
  institution: 'Global Academy of Technology',
  pageSetup: {
    pageSize: 'A4',
    marginsInches: { top: 0.9, bottom: 0.75, left: 0.85, right: 0.85 },
    fontFamily: 'Times New Roman',
    fontSizePt: 11
  },
  header: {
    enabled: true,
    title: 'GLOBAL ACADEMY OF TECHNOLOGY',
    subtitles: ['Autonomous Institution'],
    department: 'Electronics and Communication Engineering',
    showDivider: true
  },
  footer: {
    enabled: true,
    leftText: 'Virtual Lab Report',
    showPageNumbers: true,
    pageNumberFormat: 'Page {current} of {total}'
  },
  coverPage: {
    documentTitle: 'Tool Based Assignment',
    badgeText: 'SDG 4: Quality Education',
    fields: [
      { key: 'subjectCode', label: 'Subject Code', type: 'text', required: true },
      { key: 'studentName', label: 'Name', type: 'text', required: true }
    ]
  },
  toc: {
    enabled: true,
    title: 'INDEX',
    style: 'both',
    columns: ['SL.NO', 'EXPERIMENTS']
  },
  sectionSchema: {
    itemPrefix: 'Experiment',
    numberingStyle: 'numeric'
  },
  signOff: {
    enabled: true,
    leftLabel: 'Faculty Incharge',
    leftDetailsKey: 'facultyIncharge',
    rightLabel: 'HOD, ECE',
    rightDetails: 'Dept. of ECE'
  },
  pptThemeDefault: 'gat-classic'
};

function makeSampleProject(projectId) {
  return {
    id: projectId,
    title: 'ECE Virtual Lab Report',
    templateId: 'gat-virtual-lab',
    metadata: {
      subjectCode: 'BESC26104C',
      studentName: 'Bhubalan S',
      facultyIncharge: 'Mrs. Sushma K Sattigeri'
    },
    headerFooter: {
      header: TEMPLATE.header,
      footer: TEMPLATE.footer
    },
    sections: [
      {
        id: 'sec-1',
        title: "Ohm's Law",
        content: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: "Verification of Ohm's Law [@boylestad2016]." }]
            },
            {
              type: 'image',
              attrs: {
                src: `/uploads/${projectId}/circuit.png`,
                alt: 'Ohm Circuit',
                title: 'Ohm Circuit Diagram'
              }
            },
            {
              type: 'table',
              content: [
                {
                  type: 'tableRow',
                  content: [
                    { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Voltage' }] }] },
                    { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Current' }] }] }
                  ]
                },
                {
                  type: 'tableRow',
                  content: [
                    { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '2' }] }] },
                    { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '2.0' }] }] }
                  ]
                },
                {
                  type: 'tableRow',
                  content: [
                    { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '4' }] }] },
                    { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '4.0' }] }] }
                  ]
                }
              ]
            }
          ]
        }
      }
    ],
    citations: [
      {
        id: 'boylestad2016',
        key: 'boylestad2016',
        title: 'Introductory Circuit Analysis',
        authors: 'Robert L. Boylestad',
        year: '2016',
        venue: 'Pearson'
      }
    ],
    slidesConfig: { theme: 'gat-classic' }
  };
}

test('generateDocxBuffer creates a valid Word .docx with cover, TOC, image, table, and references', async () => {
  const tmpUploads = fs.mkdtempSync(path.join(os.tmpdir(), 'docx-test-'));
  const projectId = 'proj_test1';
  fs.mkdirSync(path.join(tmpUploads, projectId), { recursive: true });
  fs.writeFileSync(path.join(tmpUploads, projectId, 'circuit.png'), TINY_PNG);

  try {
    const buffer = await generateDocxBuffer({
      project: makeSampleProject(projectId),
      template: TEMPLATE,
      uploadsRoot: tmpUploads
    });
    assert.ok(Buffer.isBuffer(buffer));
    assert.equal(buffer.subarray(0, 2).toString('ascii'), 'PK');

    const zip = await JSZip.loadAsync(buffer);
    const docXml = await zip.file('word/document.xml').async('string');
    const headerXml = await zip.file('word/header1.xml').async('string');

    assert.match(docXml, /Tool Based Assignment/);
    assert.match(docXml, /BESC26104C/);
    assert.match(docXml, /INDEX/);
    assert.match(docXml, /Experiment 1: Ohm(&apos;|')s Law/);
    assert.match(docXml, /Figure 1\.1: Ohm Circuit Diagram/);
    assert.match(docXml, /REFERENCES/);
    assert.match(docXml, /Introductory Circuit Analysis/);
    assert.match(headerXml, /GLOBAL ACADEMY OF TECHNOLOGY/);

    const mediaFiles = Object.keys(zip.files).filter((f) => f.startsWith('word/media/'));
    assert.ok(mediaFiles.length >= 1, 'Expected embedded PNG in word/media/');
  } finally {
    fs.rmSync(tmpUploads, { recursive: true, force: true });
  }
});

test('generatePptxBuffer creates a valid .pptx with master slide, image, and native chart', async () => {
  const tmpUploads = fs.mkdtempSync(path.join(os.tmpdir(), 'pptx-test-'));
  const projectId = 'proj_test2';
  fs.mkdirSync(path.join(tmpUploads, projectId), { recursive: true });
  fs.writeFileSync(path.join(tmpUploads, projectId, 'circuit.png'), TINY_PNG);

  try {
    const buffer = await generatePptxBuffer({
      project: makeSampleProject(projectId),
      template: TEMPLATE,
      uploadsRoot: tmpUploads,
      themeId: 'academic-navy'
    });
    assert.ok(Buffer.isBuffer(buffer));
    assert.equal(buffer.subarray(0, 2).toString('ascii'), 'PK');

    const zip = await JSZip.loadAsync(buffer);
    const slide1 = await zip.file('ppt/slides/slide1.xml').async('string');
    assert.match(slide1, /ECE Virtual Lab Report/);

    const charts = Object.keys(zip.files).filter((f) => f.startsWith('ppt/charts/chart'));
    assert.ok(charts.length >= 1, 'Expected auto-generated PowerPoint chart from numeric table');

    const media = Object.keys(zip.files).filter((f) => f.startsWith('ppt/media/'));
    assert.ok(media.length >= 1, 'Expected embedded PNG in ppt/media/');
  } finally {
    fs.rmSync(tmpUploads, { recursive: true, force: true });
  }
});
