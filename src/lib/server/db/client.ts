import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import * as schema from './schema.js';

/**
 * Repositories only see this type and always await their queries, so moving to an async driver
 * (Turso, Postgres) means changing this file and the schema dialect, not the callers.
 */
export type Db = BetterSQLite3Database<typeof schema>;

export interface Connection {
	db: Db;
	/** Runs one unit of work at a time and rolls it back if anything throws. */
	transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
	close(): void;
}

export function connect(path: string): Connection {
	if (path !== ':memory:') mkdirSync(dirname(resolve(path)), { recursive: true });
	const sqlite = new Database(path);
	sqlite.pragma('journal_mode = WAL');
	sqlite.pragma('foreign_keys = ON');
	sqlite.pragma('busy_timeout = 5000');
	const db = drizzle(sqlite, { schema });

	// better-sqlite3's own transaction helper cannot span an await. There is one connection, so
	// units of work queue here to keep one request's writes out of another's transaction.
	let queue: Promise<unknown> = Promise.resolve();

	return {
		db,
		transaction(work) {
			const run = queue.then(async () => {
				sqlite.exec('BEGIN IMMEDIATE');
				try {
					const result = await work(db);
					sqlite.exec('COMMIT');
					return result;
				} catch (error) {
					sqlite.exec('ROLLBACK');
					throw error;
				}
			});
			queue = run.catch(() => undefined);
			return run;
		},
		close: () => sqlite.close()
	};
}

export function runMigrations(connection: Connection): void {
	migrate(connection.db, { migrationsFolder: resolve(process.env.MIGRATIONS_PATH ?? 'drizzle') });
}
