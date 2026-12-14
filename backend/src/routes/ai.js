import { Router } from 'express';
import { z } from 'zod';
import { parseBibTeX } from '../services/bibtexService.js';
import { getProject } from '../services/projectService.js';
import { generateGroundedDraft } from '../services/ragService.js';

const DraftRequestSchema = z.object({
  prompt: z.string().min(2).max(1500),
  sectionTitle: z.string().max(200).optional().default(''),
  draftMode: z.enum(['aim', 'explanation', 'results']).optional().default('explanation')
});

export function createAiRouter(db) {
  const router = Router();

  router.post('/bibtex/parse', (req, res) => {
    const raw = req.body?.bibtex;
    if (typeof raw !== 'string') {
      return res.status(400).json({ error: 'Field "bibtex" must be a string' });
    }
    const entries = parseBibTeX(raw);
    res.json({ entries });
  });

  router.post('/projects/:id/ai/draft', async (req, res) => {
    try {
      const project = getProject(db, req.params.id);
      if (!project) return res.status(404).json({ error: 'Project not found' });

      const parsed = DraftRequestSchema.parse(req.body);
      const result = await generateGroundedDraft({
        prompt: parsed.prompt,
        sectionTitle: parsed.sectionTitle,
        references: project.citations,
        draftMode: parsed.draftMode
      });

      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  return router;
}
