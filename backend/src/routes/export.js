import { Router } from 'express';
import { generateDocxBuffer } from '../services/docxService.js';
import { generatePptxBuffer, PPT_THEMES } from '../services/pptxService.js';
import { getProject } from '../services/projectService.js';
import { sanitizeFilename } from '../services/sanitizeService.js';
import { getTemplate } from '../services/templateService.js';

export function createExportRouter(db, uploadsRoot) {
  const router = Router();

  router.get('/export/themes', (_req, res) => {
    res.json({
      themes: Object.entries(PPT_THEMES).map(([id, t]) => ({
        id,
        name: t.name,
        primary: t.primary,
        accent: t.accent,
        coverBg: t.coverBg
      }))
    });
  });

  router.get('/projects/:id/export/docx', async (req, res, next) => {
    try {
      const project = getProject(db, req.params.id);
      if (!project) return res.status(404).json({ error: 'Project not found' });
      const template = getTemplate(db, project.templateId);
      if (!template) return res.status(404).json({ error: 'Project template not found' });

      const buffer = await generateDocxBuffer({ project, template, uploadsRoot });
      const fileSlug = sanitizeFilename(project.title.toLowerCase().replace(/\s+/g, '-')).replace(/\.[^.]+$/, '');
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${fileSlug || 'report'}.docx"`);
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  });

  router.get('/projects/:id/export/pptx', async (req, res, next) => {
    try {
      const project = getProject(db, req.params.id);
      if (!project) return res.status(404).json({ error: 'Project not found' });
      const template = getTemplate(db, project.templateId);
      if (!template) return res.status(404).json({ error: 'Project template not found' });

      const themeId = typeof req.query.theme === 'string' ? req.query.theme : undefined;
      const buffer = await generatePptxBuffer({
        project,
        template,
        uploadsRoot,
        themeId
      });
      const fileSlug = sanitizeFilename(project.title.toLowerCase().replace(/\s+/g, '-')).replace(/\.[^.]+$/, '');
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${fileSlug || 'slides'}.pptx"`);
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
