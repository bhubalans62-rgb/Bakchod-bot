import { Router } from 'express';
import {
  createProject,
  createSnapshot,
  deleteProject,
  getProject,
  listProjects,
  listSnapshots,
  restoreSnapshot,
  updateProject
} from '../services/projectService.js';

export function createProjectsRouter(db) {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ projects: listProjects(db) });
  });

  router.post('/', (req, res) => {
    try {
      const project = createProject(db, req.body);
      res.status(201).json({ project });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/:id', (req, res) => {
    const project = getProject(db, req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ project });
  });

  router.patch('/:id', (req, res) => {
    try {
      const updated = updateProject(db, req.params.id, req.body);
      if (!updated) return res.status(404).json({ error: 'Project not found' });
      res.json({ project: updated });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/:id', (req, res) => {
    const ok = deleteProject(db, req.params.id);
    if (!ok) return res.status(404).json({ error: 'Project not found' });
    res.json({ deleted: true });
  });

  router.get('/:id/versions', (req, res) => {
    const project = getProject(db, req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ versions: listSnapshots(db, req.params.id) });
  });

  router.post('/:id/versions', (req, res) => {
    const message = req.body?.message || 'Saved snapshot';
    const version = createSnapshot(db, req.params.id, message);
    if (!version) return res.status(404).json({ error: 'Project not found' });
    res.status(201).json({ version });
  });

  router.post('/:id/versions/:versionId/restore', (req, res) => {
    const restored = restoreSnapshot(db, req.params.id, req.params.versionId);
    if (!restored) return res.status(404).json({ error: 'Snapshot or project not found' });
    res.json({ project: restored });
  });

  return router;
}
