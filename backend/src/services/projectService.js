import crypto from 'node:crypto';
import { z } from 'zod';
import { getTemplate } from './templateService.js';
import { sanitizeText, sanitizeTiptapDoc } from './sanitizeService.js';

export const SectionSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().min(1).max(200),
  content: z.any().optional(),
  plainText: z.string().optional().default('')
});

export const CitationSchema = z.object({
  id: z.string().min(1).max(100),
  key: z.string().min(1).max(100),
  entryType: z.string().max(40).optional().default('misc'),
  title: z.string().min(1).max(500),
  authors: z.string().max(500).optional().default('Unknown Author'),
  year: z.string().max(20).optional().default('n.d.'),
  venue: z.string().max(300).optional().default(''),
  url: z.string().max(500).optional().default(''),
  doi: z.string().max(200).optional().default(''),
  excerpt: z.string().max(5000).optional().default('')
});

export const CreateProjectSchema = z.object({
  title: z.string().min(1).max(200),
  templateId: z.string().min(1).max(64).default('gat-virtual-lab'),
  seedSampleData: z.boolean().optional().default(true)
});

export const UpdateProjectSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  templateId: z.string().min(1).max(64).optional(),
  metadata: z.record(z.string(), z.string().max(5000)).optional(),
  headerFooter: z.any().optional(),
  sections: z.array(SectionSchema).optional(),
  citations: z.array(CitationSchema).optional(),
  slidesConfig: z.object({ theme: z.string().max(64) }).optional(),
  currentStep: z.number().int().min(1).max(4).optional()
});

function tiptapParagraph(text) {
  return { type: 'paragraph', content: [{ type: 'text', text }] };
}

function tiptapHeading(level, text) {
  return { type: 'heading', attrs: { level }, content: [{ type: 'text', text }] };
}

function buildSampleLabSections() {
  return [
    {
      id: 'sec-1',
      title: "Ohm's Law Verification",
      plainText: "Aim: Verify Ohm's Law in series and parallel resistor networks.",
      content: {
        type: 'doc',
        content: [
          tiptapHeading(3, 'Aim'),
          tiptapParagraph(
            "At the end of the experiment, the student would be able to explain Ohm's Law, verify V-I linearity for resistors, and analyze series and parallel combinations."
          ),
          tiptapHeading(3, 'Components Used'),
          tiptapParagraph('DC power supply, Resistor (1 kOhm), Ammeter, Voltmeter, Connecting wires, Virtual laboratory simulation.'),
          tiptapHeading(3, 'Explanation'),
          tiptapParagraph(
            "According to Ohm's Law, the current flowing through a conductor is directly proportional to the applied voltage provided temperature remains constant [@boylestad2016]. Voltage and current readings are recorded across 2 V to 12 V to verify linearity [@vlab2024]."
          ),
          tiptapHeading(3, 'Observations (R = 1 kOhm)'),
          {
            type: 'table',
            content: [
              {
                type: 'tableRow',
                content: [
                  { type: 'tableHeader', content: [tiptapParagraph('Voltage (V)')] },
                  { type: 'tableHeader', content: [tiptapParagraph('Current (mA)')] }
                ]
              },
              ...[
                ['2', '2.00'],
                ['4', '4.00'],
                ['6', '6.00'],
                ['8', '8.00'],
                ['10', '10.0'],
                ['12', '12.0']
              ].map(([v, c]) => ({
                type: 'tableRow',
                content: [
                  { type: 'tableCell', content: [tiptapParagraph(v)] },
                  { type: 'tableCell', content: [tiptapParagraph(c)] }
                ]
              }))
            ]
          },
          tiptapHeading(3, 'Results'),
          tiptapParagraph(
            "Thus, Ohm's Law was verified experimentally; the V-I plot forms a straight line passing through the origin [@boylestad2016]."
          )
        ]
      }
    },
    {
      id: 'sec-2',
      title: 'V-I Characteristics of a PN Junction Diode',
      plainText: 'Study forward and reverse bias characteristics of Silicon and Germanium diodes.',
      content: {
        type: 'doc',
        content: [
          tiptapHeading(3, 'Aim'),
          tiptapParagraph(
            'To study the structure and forward/reverse bias V-I characteristics of Silicon and Germanium PN junction diodes.'
          ),
          tiptapHeading(3, 'Explanation'),
          tiptapParagraph(
            'In forward bias, the depletion region narrows and current rises rapidly after reaching the cut-in voltage (~0.7 V for Silicon and ~0.3 V for Germanium) [@sedra2020].'
          ),
          tiptapHeading(3, 'Results'),
          tiptapParagraph(
            'The forward and reverse V-I characteristics were plotted and cut-in voltages were observed at approximately 0.7 V (Si) and 0.3 V (Ge) [@sedra2020].'
          )
        ]
      }
    }
  ];
}

function buildDefaultSampleCitations() {
  return [
    {
      id: 'boylestad2016',
      key: 'boylestad2016',
      entryType: 'book',
      title: 'Introductory Circuit Analysis',
      authors: 'Robert L. Boylestad',
      year: '2016',
      venue: 'Pearson Education',
      url: '',
      doi: '',
      excerpt:
        "Ohm's law states that the current through a conductor between two points is directly proportional to the voltage across the two points when temperature and physical conditions remain constant, yielding a linear V-I characteristic passing through the origin."
    },
    {
      id: 'sedra2020',
      key: 'sedra2020',
      entryType: 'book',
      title: 'Microelectronic Circuits',
      authors: 'Adel S. Sedra and Kenneth C. Smith',
      year: '2020',
      venue: 'Oxford University Press',
      url: '',
      doi: '',
      excerpt:
        'A PN junction diode conducts significantly in forward bias once the applied voltage exceeds the cut-in barrier potential (approximately 0.7 V for Silicon and 0.3 V for Germanium) and blocks current in reverse bias except for a small saturation current.'
    },
    {
      id: 'vlab2024',
      key: 'vlab2024',
      entryType: 'misc',
      title: 'Virtual Labs — Basic Electronics Simulation Platform',
      authors: 'Ministry of Education Virtual Labs Consortium',
      year: '2024',
      venue: 'Virtual Labs India',
      url: 'https://www.vlab.co.in',
      doi: '',
      excerpt:
        'Virtual laboratory simulations enable interactive circuit wiring, DC sweep measurements, experimental table recording, and automated V-I plotting for undergraduate electronics laboratories.'
    }
  ];
}

function mapProjectRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    templateId: row.template_id,
    metadata: JSON.parse(row.metadata_json),
    headerFooter: JSON.parse(row.header_footer_json),
    sections: JSON.parse(row.sections_json),
    citations: JSON.parse(row.citations_json),
    slidesConfig: JSON.parse(row.slides_config_json),
    currentStep: row.current_step,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function listProjects(db) {
  const rows = db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all();
  return rows.map(mapProjectRow);
}

export function getProject(db, id) {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  return mapProjectRow(row);
}

export function createProject(db, input) {
  const parsed = CreateProjectSchema.parse(input);
  const template = getTemplate(db, parsed.templateId);
  if (!template) {
    throw new Error(`Template "${parsed.templateId}" not found`);
  }

  const id = `proj_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const metadata = {};
  for (const field of template.coverPage.fields) {
    metadata[field.key] = field.defaultValue || '';
  }

  const headerFooter = {
    header: template.header,
    footer: template.footer
  };

  const sections = parsed.seedSampleData
    ? buildSampleLabSections()
    : [
        {
          id: 'sec-1',
          title: 'Introduction & Aim',
          plainText: '',
          content: {
            type: 'doc',
            content: [
              tiptapHeading(3, 'Aim'),
              tiptapParagraph('Describe the objective of this section.')
            ]
          }
        }
      ];

  const citations = parsed.seedSampleData ? buildDefaultSampleCitations() : [];
  const slidesConfig = { theme: template.pptThemeDefault || 'gat-classic' };

  db.prepare(`
    INSERT INTO projects (
      id, title, template_id, metadata_json, header_footer_json,
      sections_json, citations_json, slides_config_json, current_step, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(
    id,
    sanitizeText(parsed.title, 200),
    template.id,
    JSON.stringify(metadata),
    JSON.stringify(headerFooter),
    JSON.stringify(sections),
    JSON.stringify(citations),
    JSON.stringify(slidesConfig),
    now,
    now
  );

  const created = getProject(db, id);
  createSnapshot(db, id, 'Initial project created');
  return created;
}

export function updateProject(db, id, patch) {
  const existing = getProject(db, id);
  if (!existing) return null;

  const parsed = UpdateProjectSchema.parse(patch);
  const now = new Date().toISOString();

  const nextTitle = parsed.title !== undefined ? sanitizeText(parsed.title, 200) : existing.title;
  const nextTemplateId = parsed.templateId || existing.templateId;
  const nextMetadata = parsed.metadata
    ? Object.fromEntries(Object.entries(parsed.metadata).map(([k, v]) => [sanitizeText(k, 64), sanitizeText(v, 5000)]))
    : existing.metadata;
  const nextHeaderFooter = parsed.headerFooter !== undefined ? parsed.headerFooter : existing.headerFooter;
  const nextSections = parsed.sections
    ? parsed.sections.map((s) => ({
        id: sanitizeText(s.id, 64),
        title: sanitizeText(s.title, 200),
        plainText: sanitizeText(s.plainText || '', 50000),
        content: sanitizeTiptapDoc(s.content || { type: 'doc', content: [] })
      }))
    : existing.sections;
  const nextCitations = parsed.citations !== undefined ? parsed.citations : existing.citations;
  const nextSlidesConfig = parsed.slidesConfig !== undefined ? parsed.slidesConfig : existing.slidesConfig;
  const nextStep = parsed.currentStep !== undefined ? parsed.currentStep : existing.currentStep;

  db.prepare(`
    UPDATE projects SET
      title = ?,
      template_id = ?,
      metadata_json = ?,
      header_footer_json = ?,
      sections_json = ?,
      citations_json = ?,
      slides_config_json = ?,
      current_step = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    nextTitle,
    nextTemplateId,
    JSON.stringify(nextMetadata),
    JSON.stringify(nextHeaderFooter),
    JSON.stringify(nextSections),
    JSON.stringify(nextCitations),
    JSON.stringify(nextSlidesConfig),
    nextStep,
    now,
    id
  );

  return getProject(db, id);
}

export function deleteProject(db, id) {
  const info = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  return info.changes > 0;
}

export function createSnapshot(db, projectId, message = 'Manual snapshot') {
  const project = getProject(db, projectId);
  if (!project) return null;

  const last = db
    .prepare('SELECT COALESCE(MAX(version_number), 0) AS max_ver FROM project_versions WHERE project_id = ?')
    .get(projectId);
  const nextVer = (last?.max_ver || 0) + 1;
  const versionId = `ver_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO project_versions (id, project_id, version_number, message, snapshot_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(versionId, projectId, nextVer, sanitizeText(message, 200), JSON.stringify(project), now);

  return {
    id: versionId,
    projectId,
    versionNumber: nextVer,
    message: sanitizeText(message, 200),
    createdAt: now
  };
}

export function listSnapshots(db, projectId) {
  return db
    .prepare('SELECT id, project_id, version_number, message, created_at FROM project_versions WHERE project_id = ? ORDER BY version_number DESC')
    .all(projectId)
    .map((r) => ({
      id: r.id,
      projectId: r.project_id,
      versionNumber: r.version_number,
      message: r.message,
      createdAt: r.created_at
    }));
}

export function restoreSnapshot(db, projectId, versionId) {
  const row = db
    .prepare('SELECT snapshot_json, version_number FROM project_versions WHERE id = ? AND project_id = ?')
    .get(versionId, projectId);
  if (!row) return null;

  const snap = JSON.parse(row.snapshot_json);
  const restored = updateProject(db, projectId, {
    title: snap.title,
    templateId: snap.templateId,
    metadata: snap.metadata,
    headerFooter: snap.headerFooter,
    sections: snap.sections,
    citations: snap.citations,
    slidesConfig: snap.slidesConfig,
    currentStep: snap.currentStep
  });
  createSnapshot(db, projectId, `Reverted to v${row.version_number}`);
  return restored;
}
