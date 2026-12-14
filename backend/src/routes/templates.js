import { Router } from 'express';
import { listTemplates, getTemplate, saveCustomTemplate } from '../services/templateService.js';

export function createTemplatesRouter(db) {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ templates: listTemplates(db) });
  });

  router.get('/:id', (req, res) => {
    const tpl = getTemplate(db, req.params.id);
    if (!tpl) return res.status(404).json({ error: 'Template not found' });
    res.json({ template: tpl });
  });

  router.post('/', (req, res, next) => {
    try {
      const saved = saveCustomTemplate(db, req.body);
      res.status(201).json({ template: saved });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  return router;
}
