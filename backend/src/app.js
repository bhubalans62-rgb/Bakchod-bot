import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { createDatabase } from './db/database.js';
import { createAiRouter } from './routes/ai.js';
import { createExportRouter } from './routes/export.js';
import { createProjectsRouter } from './routes/projects.js';
import { createTemplatesRouter } from './routes/templates.js';
import { createUploadsRouter } from './routes/uploads.js';
import { seedBuiltinTemplates } from './services/templateService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

export function createApp(options = {}) {
  const dbPath = options.dbPath || path.join(PROJECT_ROOT, 'backend', 'data', 'studio.sqlite');
  const presetsDir = options.presetsDir || path.join(PROJECT_ROOT, 'templates', 'presets');
  const uploadsRoot = options.uploadsRoot || path.join(PROJECT_ROOT, 'backend', 'uploads');

  fs.mkdirSync(uploadsRoot, { recursive: true });

  const db = createDatabase(dbPath);
  seedBuiltinTemplates(db, presetsDir);

  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || ['http://localhost:5173', 'http://127.0.0.1:5173']
    })
  );

  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false
    })
  );

  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'automate-beta-backend' });
  });

  app.use('/uploads', express.static(uploadsRoot, { dotfiles: 'deny', index: false }));
  app.use('/api/templates', createTemplatesRouter(db));
  app.use('/api/projects', createProjectsRouter(db));
  app.use('/api/projects', createUploadsRouter(db, uploadsRoot));
  app.use('/api', createAiRouter(db));
  app.use('/api', createExportRouter(db, uploadsRoot));

  // Serve built frontend in production if present
  const frontendDist = path.join(PROJECT_ROOT, 'frontend', 'dist');
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    res.status(status).json({ error: err.message || 'Internal Server Error' });
  });

  return { app, db, uploadsRoot };
}
