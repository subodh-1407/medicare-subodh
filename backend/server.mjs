import { randomBytes } from 'node:crypto';
import { openDatabase } from './db.mjs';
import { createApp } from './app.mjs';

const database = await openDatabase({ directory: process.env.DATABASE_URL ? undefined : '.medicare-data' });
const secret = process.env.JWT_SECRET || randomBytes(48).toString('hex');
const port = Number(process.env.PORT || 3000);
const app = createApp(database, secret);
app.listen(port, '127.0.0.1', () => console.log(`MediCare API ready on http://127.0.0.1:${port}`));

