import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import type { Db } from '../db/index.js';
import { scenarioRuns, scenarios } from '../db/schema.js';

export type ScenarioRow = typeof scenarios.$inferSelect;
export type RunRow = typeof scenarioRuns.$inferSelect;

export const scenarioRepo = {
	async list(db: Db): Promise<ScenarioRow[]> {
		return await db.select().from(scenarios).orderBy(asc(scenarios.position));
	},
	async find(db: Db, id: string): Promise<ScenarioRow | undefined> {
		return (await db.select().from(scenarios).where(eq(scenarios.id, id)))[0];
	},
	async upsert(db: Db, values: typeof scenarios.$inferInsert) {
		const { id: _id, ...rest } = values;
		await db.insert(scenarios).values(values).onConflictDoUpdate({ target: scenarios.id, set: rest });
	},

	async findRun(db: Db, classroomId: string, id: string): Promise<RunRow | undefined> {
		return (
			await db
				.select()
				.from(scenarioRuns)
				.where(and(eq(scenarioRuns.classroomId, classroomId), eq(scenarioRuns.id, id)))
		)[0];
	},
	async listRuns(db: Db, classroomId: string, status: RunRow['status']): Promise<RunRow[]> {
		return await db
			.select()
			.from(scenarioRuns)
			.where(and(eq(scenarioRuns.classroomId, classroomId), eq(scenarioRuns.status, status)))
			.orderBy(desc(scenarioRuns.gradedAt), desc(scenarioRuns.startedAt));
	},
	async findActiveRun(
		db: Db,
		classroomId: string,
		studentId: string | null
	): Promise<RunRow | undefined> {
		return (
			await db
				.select()
				.from(scenarioRuns)
				.where(
					and(
						eq(scenarioRuns.classroomId, classroomId),
						eq(scenarioRuns.status, 'in_progress'),
						studentId ? eq(scenarioRuns.studentId, studentId) : isNull(scenarioRuns.studentId)
					)
				)
				.orderBy(desc(scenarioRuns.startedAt))
				.limit(1)
		)[0];
	},
	/** Runs still being worked on, keyed by the order they are attached to. */
	async activeRunsByOrder(db: Db, orderIds: string[]): Promise<Map<string, RunRow>> {
		if (orderIds.length === 0) return new Map();
		const rows = await db
			.select()
			.from(scenarioRuns)
			.where(and(inArray(scenarioRuns.orderId, orderIds), eq(scenarioRuns.status, 'in_progress')));
		return new Map(rows.map((row) => [row.orderId!, row]));
	},
	async insertRun(db: Db, values: typeof scenarioRuns.$inferInsert): Promise<RunRow> {
		return (await db.insert(scenarioRuns).values(values).returning())[0]!;
	},
	async updateRun(db: Db, id: string, values: Partial<typeof scenarioRuns.$inferInsert>) {
		return (await db.update(scenarioRuns).set(values).where(eq(scenarioRuns.id, id)).returning())[0]!;
	},
	async abandonActiveRuns(db: Db, classroomId: string) {
		await db
			.update(scenarioRuns)
			.set({ status: 'abandoned' })
			.where(
				and(eq(scenarioRuns.classroomId, classroomId), eq(scenarioRuns.status, 'in_progress'))
			);
	}
};
