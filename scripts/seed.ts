import { rmSync } from 'node:fs';
import { prepareDatabase } from '../src/lib/server/db/index.js';

const path = process.env.DATABASE_PATH ?? './data/app.db';

if (process.argv.includes('--fresh')) {
	for (const suffix of ['', '-wal', '-shm']) rmSync(path + suffix, { force: true });
}

await prepareDatabase();
console.log(`Database ready at ${path}`);
