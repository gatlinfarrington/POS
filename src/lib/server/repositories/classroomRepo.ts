import { and, asc, eq, lt } from 'drizzle-orm';
import type { Db } from '../db/index.js';
import { classrooms, sessions, students } from '../db/schema.js';

export type ClassroomRow = typeof classrooms.$inferSelect;
export type StudentRow = typeof students.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;

export const classroomRepo = {
	async findById(db: Db, id: string): Promise<ClassroomRow | undefined> {
		return (await db.select().from(classrooms).where(eq(classrooms.id, id)))[0];
	},
	async findByCode(db: Db, code: string): Promise<ClassroomRow | undefined> {
		return (await db.select().from(classrooms).where(eq(classrooms.code, code)))[0];
	},
	async findFirstDemo(db: Db): Promise<ClassroomRow | undefined> {
		return (
			await db
				.select()
				.from(classrooms)
				.where(eq(classrooms.isDemo, true))
				.orderBy(asc(classrooms.createdAt))
				.limit(1)
		)[0];
	},
	async insert(db: Db, values: typeof classrooms.$inferInsert): Promise<ClassroomRow> {
		return (await db.insert(classrooms).values(values).returning())[0]!;
	},
	async update(db: Db, id: string, values: Partial<typeof classrooms.$inferInsert>) {
		await db.update(classrooms).set(values).where(eq(classrooms.id, id));
	},

	async listStudents(db: Db, classroomId: string): Promise<StudentRow[]> {
		return await db
			.select()
			.from(students)
			.where(eq(students.classroomId, classroomId))
			.orderBy(asc(students.createdAt), asc(students.displayName));
	},
	async findStudent(db: Db, classroomId: string, id: string): Promise<StudentRow | undefined> {
		return (
			await db
				.select()
				.from(students)
				.where(and(eq(students.classroomId, classroomId), eq(students.id, id)))
		)[0];
	},
	async findStudentByPin(db: Db, classroomId: string, pin: string): Promise<StudentRow | undefined> {
		return (
			await db
				.select()
				.from(students)
				.where(and(eq(students.classroomId, classroomId), eq(students.pin, pin)))
		)[0];
	},
	async insertStudent(db: Db, values: typeof students.$inferInsert): Promise<StudentRow> {
		return (await db.insert(students).values(values).returning())[0]!;
	},
	async updateStudent(db: Db, id: string, values: Partial<typeof students.$inferInsert>) {
		return (await db.update(students).set(values).where(eq(students.id, id)).returning())[0]!;
	},
	async deleteStudent(db: Db, id: string) {
		await db.delete(students).where(eq(students.id, id));
	},

	async findSession(db: Db, id: string): Promise<SessionRow | undefined> {
		return (await db.select().from(sessions).where(eq(sessions.id, id)))[0];
	},
	async insertSession(db: Db, values: typeof sessions.$inferInsert) {
		await db.insert(sessions).values(values);
	},
	async deleteSession(db: Db, id: string) {
		await db.delete(sessions).where(eq(sessions.id, id));
	},
	async deleteStudentSessions(db: Db, studentId: string) {
		await db.delete(sessions).where(eq(sessions.studentId, studentId));
	},
	async deleteExpiredSessions(db: Db, now: Date) {
		await db.delete(sessions).where(lt(sessions.expiresAt, now));
	}
};
