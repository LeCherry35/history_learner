/** Rebuilds data/demo.db from the real database (`npm run demo:reset`). Stop `dev:demo` first. */
import { buildDemoDb, demoDbFile } from '../server/demoDb.ts';

buildDemoDb();
console.log(`demo database rebuilt: ${demoDbFile}`);
