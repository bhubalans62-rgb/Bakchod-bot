import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

test('Full vertical-slice API workflow: templates, project CRUD, snapshots, uploads, RAG, and exports', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'api-int-'));
  const { app, db } = createApp({
    dbPath: ':memory:',
    uploadsRoot: tmpDir
  });

  try {
    // 1. Templates
    const tplRes = await request(app).get('/api/templates').expect(200);
    assert.ok(tplRes.body.templates.length >= 2);
    assert.ok(tplRes.body.templates.some((t) => t.id === 'gat-virtual-lab'));

    // 2. Create project
    const createRes = await request(app)
      .post('/api/projects')
      .send({ title: 'Integration Lab Project', templateId: 'gat-virtual-lab', seedSampleData: true })
      .expect(201);
    const projectId = createRes.body.project.id;
    assert.equal(createRes.body.project.sections.length, 2);

    // 3. Save snapshot, mutate title, then restore snapshot
    const snapRes = await request(app)
      .post(`/api/projects/${projectId}/versions`)
      .send({ message: 'Before title change' })
      .expect(201);

    await request(app)
      .patch(`/api/projects/${projectId}`)
      .send({ title: 'Mutated Title' })
      .expect(200);

    const restored = await request(app)
      .post(`/api/projects/${projectId}/versions/${snapRes.body.version.id}/restore`)
      .expect(200);
    assert.equal(restored.body.project.title, 'Integration Lab Project');

    // 4. Security check: reject non-image payload even with .png filename
    await request(app)
      .post(`/api/projects/${projectId}/uploads`)
      .field('runOcr', 'false')
      .attach('image', Buffer.from('<script>alert(1)</script>'), 'evil.png')
      .expect(400);

    // 5. Valid PNG upload (with runOcr=false for deterministic fast test)
    const upRes = await request(app)
      .post(`/api/projects/${projectId}/uploads`)
      .field('caption', 'Lab Diagram')
      .field('runOcr', 'false')
      .attach('image', TINY_PNG, 'diagram.png')
      .expect(201);
    assert.equal(upRes.body.upload.mimeType, 'image/png');

    // 6. AI RAG grounded draft
    const ragRes = await request(app)
      .post(`/api/projects/${projectId}/ai/draft`)
      .send({
        prompt: 'Explain diode forward cut-in voltage',
        sectionTitle: 'PN Junction Diode',
        draftMode: 'explanation'
      })
      .expect(200);
    assert.ok(ragRes.body.claimEvidence.length >= 1);
    assert.match(ragRes.body.draftText, /\[@sedra2020\]/);

    // 7. Export DOCX & PPTX
    const binaryParser = (res, callback) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => callback(null, Buffer.concat(chunks)));
    };

    const docxRes = await request(app)
      .get(`/api/projects/${projectId}/export/docx`)
      .buffer(true)
      .parse(binaryParser)
      .expect(200);
    assert.equal(docxRes.body.subarray(0, 2).toString('ascii'), 'PK');

    const pptxRes = await request(app)
      .get(`/api/projects/${projectId}/export/pptx?theme=academic-navy`)
      .buffer(true)
      .parse(binaryParser)
      .expect(200);
    assert.equal(pptxRes.body.subarray(0, 2).toString('ascii'), 'PK');
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
