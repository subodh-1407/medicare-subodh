import { randomBytes } from 'node:crypto';
import { openDatabase } from './db.mjs';
import { createApp } from './app.mjs';

const database = await openDatabase({
  directory: process.env.DATABASE_URL ? undefined : process.env.MEDICARE_DATA_DIR || '.medicare-data',
  bootstrap: process.env.MEDICARE_BOOTSTRAP === '1',
});
const secret = process.env.JWT_SECRET || randomBytes(48).toString('hex');
const port = Number(process.env.PORT || 3000);
const app = createApp(database, secret);
const host = process.env.HOST || '127.0.0.1';
app.listen(port, host, () => console.log(`MediCare API listening on ${host}:${port}`));

