import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_DIR = path.join(__dirname, 'data');
const DEFAULT_DB_PATH = path.join(DEFAULT_DB_DIR, 'siat.db');

export function createDatabase(dbPath = DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS cases (
      id TEXT PRIMARY KEY,
      n_informe TEXT DEFAULT '',
      anio TEXT DEFAULT '',
      clase_accidente TEXT DEFAULT '',
      lugar TEXT DEFAULT '',
      data TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  return {
    listCases() {
      const rows = db.prepare('SELECT data FROM cases ORDER BY updated_at DESC').all();
      return rows.map((row) => JSON.parse(row.data));
    },

    replaceCases(items) {
      const keep = new Set(items.map((item) => item.id));
      const del = db.prepare('DELETE FROM cases WHERE id = ?');
      db.exec('BEGIN');
      try {
        for (const row of db.prepare('SELECT id FROM cases').all()) if (!keep.has(row.id)) del.run(row.id);
        for (const item of items) this.upsertCase(item);
        db.exec('COMMIT');
      } catch (error) { db.exec('ROLLBACK'); throw error; }
    },

    getCase(id) {
      const row = db.prepare('SELECT data FROM cases WHERE id = ?').get(id);
      return row ? JSON.parse(row.data) : null;
    },

    upsertCase(caseData) {
      const now = new Date().toISOString();
      const payload = {
        ...caseData,
        createdAt: caseData.createdAt || now,
        updatedAt: caseData.updatedAt || now,
      };

      db.prepare(`
        INSERT INTO cases (id, n_informe, anio, clase_accidente, lugar, data, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          n_informe = excluded.n_informe,
          anio = excluded.anio,
          clase_accidente = excluded.clase_accidente,
          lugar = excluded.lugar,
          data = excluded.data,
          updated_at = excluded.updated_at
      `).run(
        payload.id,
        payload.n_informe || '',
        payload.anio || '',
        payload.clase_accidente || '',
        payload.lugar || '',
        JSON.stringify(payload),
        payload.createdAt,
        payload.updatedAt
      );

      return payload;
    },

    deleteCase(id) {
      const result = db.prepare('DELETE FROM cases WHERE id = ?').run(id);
      return result.changes > 0;
    },

    clearAll() {
      db.exec('DELETE FROM cases; DELETE FROM app_state;');
    },

    getState(key) {
      const row = db.prepare('SELECT value FROM app_state WHERE key = ?').get(key);
      return row ? row.value : null;
    },

    setState(key, value) {
      db.prepare(`
        INSERT INTO app_state (key, value)
        VALUES (?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
      `).run(key, value);
    },

    close() {
      db.close();
    },
  };
}
