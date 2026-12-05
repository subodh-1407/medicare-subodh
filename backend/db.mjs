import { readFile } from 'node:fs/promises';
import pg from 'pg';

async function seed(db) {
  const { rows } = await db.query("SELECT to_regclass('public.users') AS users");
  if (rows[0].users) return;
  const scripts = await Promise.all(['schema.sql','seed.sql'].map(file =>
    readFile(new URL('../database/'+file, import.meta.url), 'utf8')));
  const sql = scripts.map(script => script.trim().replace(/^BEGIN;\s*/i, '').replace(/\s*COMMIT;$/i, '')).join('\n');
  if (db.exec) await db.exec(sql);
  else await db.query(sql);
}

export async function openDatabase({ url = process.env.DATABASE_URL, directory, bootstrap = false } = {}) {
  if (url) {
    const pool = new pg.Pool({ connectionString: url, options: '-c timezone=Asia/Kolkata' });
    const database = {
      query: (sql, params) => pool.query(sql, params),
      async transaction(work) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await work(client);
          await client.query('COMMIT');
          return result;
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      },
      close: () => pool.end(),
    };
    if (bootstrap) await database.transaction(async client => {
      await client.query('SELECT pg_advisory_xact_lock(712540133)');
      await seed(client);
    });
    return database;
  }

  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite(directory);
  await db.exec("SET TIME ZONE 'Asia/Kolkata'");
  await db.transaction(seed);
  return db;
}

