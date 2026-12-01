import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '127.0.0.1';

export function createApp(dbPath) {
  const db = createDatabase(dbPath);
  const app = express();

  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, storage: 'sqlite' });
  });

  app.get('/api/cases', (_req, res) => {
    const cases = db.listCases();
    const activeCaseId = db.getState('active_case_id');
    res.json({ cases, activeCaseId });
  });

  app.get('/api/storage/:key', (req, res) => {
    const raw = db.getState(`storage:${req.params.key}`);
    res.json({ value: raw === null ? null : JSON.parse(raw) });
  });
  app.put('/api/storage/:key', (req, res) => {
    db.setState(`storage:${req.params.key}`, JSON.stringify(req.body?.value ?? null));
    res.json({ ok: true });
  });
  app.put('/api/cases/sync', (req, res) => {
    if (!Array.isArray(req.body?.cases)) { res.status(400).json({ error: 'Se esperaba la lista de casos.' }); return; }
    db.replaceCases(req.body.cases);
    db.setState('active_case_id', req.body.activeCaseId || '');
    res.json({ ok: true });
  });

  app.post('/api/cases', (req, res) => {
    const caseData = req.body;
    if (!caseData || !caseData.id) {
      res.status(400).json({ error: 'El caso debe incluir un id válido.' });
      return;
    }
    const saved = db.upsertCase(caseData);
    db.setState('active_case_id', saved.id);
    res.status(201).json(saved);
  });

  app.put('/api/cases/:id', (req, res) => {
    const { id } = req.params;
    const caseData = { ...req.body, id };
    const saved = db.upsertCase(caseData);
    res.json(saved);
  });

  app.delete('/api/cases/:id', (req, res) => {
    const { id } = req.params;
    db.deleteCase(id);
    const activeCaseId = db.getState('active_case_id');
    if (activeCaseId === id) {
      const remaining = db.listCases();
      db.setState('active_case_id', remaining[0]?.id || '');
    }
    res.json({ ok: true });
  });

  app.delete('/api/cases', (_req, res) => {
    db.clearAll();
    res.json({ ok: true });
  });

  app.put('/api/state/active-case', (req, res) => {
    const { activeCaseId } = req.body || {};
    db.setState('active_case_id', activeCaseId || '');
    res.json({ ok: true, activeCaseId: activeCaseId || '' });
  });

  // Servir build estático en producción si existe dist/
  const distDir = path.join(__dirname, '..', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET') { next(); return; }
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, db };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { app } = createApp();
  app.listen(PORT, HOST, () => {
    console.log(`Servidor SIAT SQLite escuchando en http://${HOST}:${PORT}`);
  });
}
