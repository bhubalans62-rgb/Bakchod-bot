import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

export const TemplateFieldSchema = z.object({
  key: z.string().min(1).max(64),
  label: z.string().min(1).max(120),
  type: z.enum(['text', 'textarea', 'select', 'date']),
  required: z.boolean().optional().default(false),
  placeholder: z.string().optional().default(''),
  defaultValue: z.string().optional().default(''),
  options: z.array(z.string()).optional()
});

export const TemplateSchema = z.object({
  id: z.string().min(2).max(64).regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(150),
  description: z.string().max(1000).optional().default(''),
  institution: z.string().max(200).optional().default(''),
  pageSetup: z.object({
    pageSize: z.enum(['A4', 'LETTER']).default('A4'),
    marginsInches: z.object({
      top: z.number().min(0.25).max(2.5),
      bottom: z.number().min(0.25).max(2.5),
      left: z.number().min(0.25).max(2.5),
      right: z.number().min(0.25).max(2.5)
    }),
    fontFamily: z.string().default('Times New Roman'),
    fontSizePt: z.number().min(8).max(18).default(11)
  }),
  header: z.object({
    enabled: z.boolean().default(true),
    title: z.string().max(200).default(''),
    subtitles: z.array(z.string().max(200)).default([]),
    department: z.string().max(200).default(''),
    showDivider: z.boolean().default(true)
  }),
  footer: z.object({
    enabled: z.boolean().default(true),
    leftText: z.string().max(200).default(''),
    showPageNumbers: z.boolean().default(true),
    pageNumberFormat: z.string().max(80).default('Page {current} of {total}')
  }),
  coverPage: z.object({
    documentTitle: z.string().min(1).max(200),
    badgeText: z.string().max(120).optional().default(''),
    fields: z.array(TemplateFieldSchema).min(1)
  }),
  toc: z.object({
    enabled: z.boolean().default(true),
    title: z.string().max(120).default('INDEX'),
    style: z.enum(['index_table', 'word_toc', 'both']).default('both'),
    columns: z.array(z.string()).default(['SL.NO', 'EXPERIMENTS'])
  }),
  sectionSchema: z.object({
    itemPrefix: z.string().max(60).default('Experiment'),
    numberingStyle: z.enum(['numeric', 'none']).default('numeric'),
    recommendedSubheadings: z.array(z.string()).default([]),
    defaultContentBlocks: z.array(z.string()).default([])
  }),
  signOff: z.object({
    enabled: z.boolean().default(false),
    leftLabel: z.string().max(120).default('Faculty Incharge'),
    leftDetailsKey: z.string().max(64).default('facultyIncharge'),
    rightLabel: z.string().max(120).default('HOD'),
    rightDetails: z.string().max(200).default('')
  }).optional(),
  pptThemeDefault: z.string().max(64).optional().default('gat-classic')
});

/**
 * Load built-in JSON preset templates from templates/presets/*.json into SQLite.
 */
export function seedBuiltinTemplates(db, presetsDir) {
  if (!fs.existsSync(presetsDir)) return;
  const files = fs.readdirSync(presetsDir).filter((f) => f.endsWith('.json'));
  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO templates (id, name, description, schema_json, is_builtin, created_at, updated_at)
    VALUES (?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      schema_json = excluded.schema_json,
      updated_at = excluded.updated_at
  `);

  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(presetsDir, file), 'utf8'));
    const parsed = TemplateSchema.parse(raw);
    upsert.run(
      parsed.id,
      parsed.name,
      parsed.description,
      JSON.stringify(parsed),
      now,
      now
    );
  }
}

export function listTemplates(db) {
  const rows = db.prepare('SELECT id, name, description, schema_json, is_builtin, created_at, updated_at FROM templates ORDER BY is_builtin DESC, name ASC').all();
  return rows.map((r) => ({
    ...JSON.parse(r.schema_json),
    isBuiltin: Boolean(r.is_builtin),
    createdAt: r.created_at,
    updatedAt: r.updated_at
  }));
}

export function getTemplate(db, id) {
  const row = db.prepare('SELECT schema_json, is_builtin, created_at, updated_at FROM templates WHERE id = ?').get(id);
  if (!row) return null;
  return {
    ...JSON.parse(row.schema_json),
    isBuiltin: Boolean(row.is_builtin),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function saveCustomTemplate(db, payload) {
  const parsed = TemplateSchema.parse(payload);
  const now = new Date().toISOString();
  const existing = db.prepare('SELECT is_builtin FROM templates WHERE id = ?').get(parsed.id);
  if (existing && existing.is_builtin === 1) {
    throw new Error('Cannot overwrite built-in template directly; choose a new template id');
  }
  db.prepare(`
    INSERT INTO templates (id, name, description, schema_json, is_builtin, created_at, updated_at)
    VALUES (?, ?, ?, ?, 0, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      schema_json = excluded.schema_json,
      updated_at = excluded.updated_at
  `).run(parsed.id, parsed.name, parsed.description, JSON.stringify(parsed), now, now);

  return getTemplate(db, parsed.id);
}
