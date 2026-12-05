import { readFile } from 'node:fs/promises';
import pg from 'pg';

export async function openDatabase({ url = process.env.DATABASE_URL, directory } = {}) {
  if (url) {
    const pool = new pg.Pool({ connectionString: url, options: '-c timezone=Asia/Kolkata' });
    return {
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
  }

  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite(directory);
  await db.exec("SET TIME ZONE 'Asia/Kolkata'");
  const { rows } = await db.query("SELECT to_regclass('public.users') AS users");
  if (!rows[0].users) {
    await db.exec(await readFile(new URL('../database/medicare_dump.sql', import.meta.url), 'utf8'));
  }
  return db;
}

