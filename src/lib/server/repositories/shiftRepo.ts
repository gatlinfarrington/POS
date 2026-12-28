import { and, desc, eq, max, ne } from 'drizzle-orm';
import type { Db } from '../db/index.js';
import { shifts } from '../db/schema.js';

export type ShiftRow = typeof shifts.$inferSelect;

export const shiftRepo = {
	async findOpen(db: Db, classroomId: string): Promise<ShiftRow | undefined> {
		return (
			await db
				.select()
				.from(shifts)
				.where(and(eq(shifts.classroomId, classroomId), eq(shifts.status, 'open')))
		)[0];
	},
	async listFinished(db: Db, classroomId: string, limit = 30): Promise<ShiftRow[]> {
		return await db
			.select()
			.from(shifts)
			.where(and(eq(shifts.classroomId, classroomId), ne(shifts.status, 'open')))
			.orderBy(desc(shifts.number))
			.limit(limit);
	},
	async open(db: Db, classroomId: string, openingFloatCents: number): Promise<ShiftRow> {
		const last = await db
			.select({ number: max(shifts.number) })
			.from(shifts)
			.where(eq(shifts.classroomId, classroomId));
		const rows = await db
			.insert(shifts)
			.values({ classroomId, openingFloatCents, number: (last[0]?.number ?? 0) + 1 })
			.returning();
		return rows[0]!;
	},
	async update(db: Db, id: string, values: Partial<typeof shifts.$inferInsert>): Promise<ShiftRow> {
		return (await db.update(shifts).set(values).where(eq(shifts.id, id)).returning())[0]!;
	},
	async remove(db: Db, id: string) {
		await db.delete(shifts).where(eq(shifts.id, id));
	}
};
