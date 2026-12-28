import { connect, runMigrations, type Connection, type Db } from './client.js';
import { seed } from './seed.js';

export type { Db } from './client.js';

// Kept on globalThis so a dev-server module reload reuses the open connection.
const holder = globalThis as typeof globalThis & { __posConnection?: Connection };

function connection(): Connection {
	holder.__posConnection ??= connect(process.env.DATABASE_PATH ?? './data/app.db');
	return holder.__posConnection;
}

export const getDb = (): Db => connection().db;

export const transaction = <T>(work: (tx: Db) => Promise<T>): Promise<T> =>
	connection().transaction(work);

/** Migrates and seeds. Safe to run on every boot: both steps skip work that is already done. */
export async function prepareDatabase(): Promise<void> {
	runMigrations(connection());
	await transaction(seed);
}

/** Points the app at a specific connection. Used by integration tests. */
export function useConnection(next: Connection): void {
	holder.__posConnection = next;
}
