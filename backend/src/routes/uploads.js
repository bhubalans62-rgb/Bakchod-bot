import crypto from 'node:crypto';
import fs from 'node:fs';
import { Router } from 'express';
import multer from 'multer';
import { getProject } from '../services/projectService.js';
import { extractTextFromImage } from '../services/ocrService.js';
import {
  detectImageMime,
  resolveSafeUploadPath,
  sanitizeFilename,
  sanitizeText
} from '../services/sanitizeService.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024 // 8 MB max per image
  }
});

const MIME_TO_EXT = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp'
};

export function createUploadsRouter(db, uploadsRoot) {
  const router = Router();

  router.get('/:id/uploads', (req, res) => {
    const project = getProject(db, req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const rows = db
      .prepare('SELECT * FROM uploads WHERE project_id = ? ORDER BY created_at DESC')
      .all(req.params.id);

    res.json({
      uploads: rows.map((r) => ({
        id: r.id,
        projectId: r.project_id,
        filename: r.filename,
        originalName: r.original_name,
        mimeType: r.mime_type,
        sizeBytes: r.size_bytes,
        caption: r.caption,
        ocrText: r.ocr_text,
        url: `/uploads/${r.project_id}/${r.filename}`,
        createdAt: r.created_at
      }))
    });
  });

  router.post('/:id/uploads', upload.single('image'), async (req, res) => {
    try {
      const project = getProject(db, req.params.id);
      if (!project) return res.status(404).json({ error: 'Project not found' });
      if (!req.file) return res.status(400).json({ error: 'No image file provided under field "image"' });

      const detectedMime = detectImageMime(req.file.buffer);
      if (!detectedMime) {
        return res.status(400).json({
          error: 'Invalid or unsupported image file. Allowed formats: PNG, JPEG, GIF, WEBP.'
        });
      }

      const id = `img_${crypto.randomBytes(6).toString('hex')}`;
      const ext = MIME_TO_EXT[detectedMime] || '.png';
      const baseSafe = sanitizeFilename(req.file.originalname).replace(/\.[^.]+$/, '');
      const storedFilename = `${id}_${baseSafe}${ext}`;
      const targetPath = resolveSafeUploadPath(uploadsRoot, project.id, storedFilename);

      fs.mkdirSync(targetPath.replace(/[^\\/]+$/, ''), { recursive: true });
      fs.writeFileSync(targetPath, req.file.buffer);

      const runOcr = req.body?.runOcr !== 'false';
      let ocrResult = { success: false, text: '', confidence: null, warning: null };
      if (runOcr) {
        ocrResult = await extractTextFromImage(req.file.buffer);
      }

      const caption = sanitizeText(req.body?.caption || baseSafe.replace(/[_-]+/g, ' '), 300);
      const now = new Date().toISOString();

      db.prepare(`
        INSERT INTO uploads (id, project_id, filename, original_name, mime_type, size_bytes, caption, ocr_text, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        project.id,
        storedFilename,
        sanitizeFilename(req.file.originalname),
        detectedMime,
        req.file.size,
        caption,
        ocrResult.text || '',
        now
      );

      res.status(201).json({
        upload: {
          id,
          projectId: project.id,
          filename: storedFilename,
          originalName: sanitizeFilename(req.file.originalname),
          mimeType: detectedMime,
          sizeBytes: req.file.size,
          caption,
          ocrText: ocrResult.text || '',
          ocrConfidence: ocrResult.confidence,
          ocrWarning: ocrResult.warning || null,
          url: `/uploads/${project.id}/${storedFilename}`,
          createdAt: now
        }
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/:id/uploads/:uploadId', (req, res) => {
    const row = db
      .prepare('SELECT * FROM uploads WHERE id = ? AND project_id = ?')
      .get(req.params.uploadId, req.params.id);
    if (!row) return res.status(404).json({ error: 'Upload not found' });

    try {
      const targetPath = resolveSafeUploadPath(uploadsRoot, req.params.id, row.filename);
      if (fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
    } catch {
      // ignore fs error
    }

    db.prepare('DELETE FROM uploads WHERE id = ?').run(row.id);
    res.json({ deleted: true });
  });

  return router;
}
