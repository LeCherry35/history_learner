/** The server on the demo database (`npm run dev:demo`); built from the real one when missing. Never exported. */
import fs from 'node:fs';
import { buildDemoDb, demoDbFile } from './demoDb.ts';

if (!fs.existsSync(demoDbFile)) buildDemoDb();
process.env.DB_FILE = demoDbFile;
await import('./index.ts');
