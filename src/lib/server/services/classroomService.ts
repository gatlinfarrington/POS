import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { Classroom, PosUser, Student } from '../../contracts/index.js';
import { getDb, transaction, type Db } from '../db/index.js';
import { publish } from '../realtime/bus.js';
import { classroomRepo, type ClassroomRow } from '../repositories/classroomRepo.js';
import { menuRepo } from '../repositories/menuRepo.js';
import { AppError, conflict, notFound } from './errors.js';
import { assertCanTryPin, recordPinFailure } from './pinGuard.js';

const SESSION_HOURS = 10;

/** Who is asking. The client address only feeds the PIN rate limit and is never stored. */
export interface PinAttempt {
	pin: string;
	client: string;
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const invalidPin = (message: string) => new AppError(403, 'invalid_pin', message);

async function toDto(db: Db, row: ClassroomRow): Promise<Classroom> {
	const menu = row.activeMenuId
		? await menuRepo.findMenu(db, row.id, row.activeMenuId)
		: undefined;
	return { ...row, menuName: menu?.name ?? 'No menu' };
}

async function createSession(
	classroomId: string,
	role: 'server' | 'manager' | 'teacher',
	studentId: string | null
): Promise<{ token: string; expiresAt: Date }> {
	const token = randomBytes(32).toString('base64url');
	const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
	await transaction(async (tx) => {
		await classroomRepo.deleteExpiredSessions(tx, new Date());
		await classroomRepo.insertSession(tx, {
			id: hashToken(token),
			classroomId,
			role,
			studentId,
			expiresAt
		});
	});
	return { token, expiresAt };
}

async function assertPinIsFree(db: Db, classroom: ClassroomRow, pin: string, exceptId?: string) {
	const holder = await classroomRepo.findStudentByPin(db, classroom.id, pin);
	if (pin === classroom.managerPin || (holder && holder.id !== exceptId)) {
		throw conflict('pin_taken', 'That PIN is already in use. Pick another one.');
	}
}

/** The gradebook lists students by name, so two people cannot share one. */
async function assertNameIsFree(db: Db, classroomId: string, name: string, exceptId?: string) {
	const roster = await classroomRepo.listStudents(db, classroomId);
	const same = (s: { displayName: string }) => s.displayName.toLowerCase() === name.toLowerCase();
	if (roster.some((student) => student.id !== exceptId && same(student))) {
		throw conflict('name_taken', `${name} is already on the roster. Add an initial.`);
	}
}

async function pickFreePin(db: Db, classroom: ClassroomRow): Promise<string> {
	const taken = new Set((await classroomRepo.listStudents(db, classroom.id)).map((s) => s.pin));
	taken.add(classroom.managerPin);
	for (;;) {
		const pin = String(randomInt(1000, 10_000));
		if (!taken.has(pin)) return pin;
	}
}

export const classroomService = {
	/** The classroom a device last joined, or the demo when it has not joined one. */
	async resolve(classroomId: string | undefined): Promise<ClassroomRow> {
		const db = getDb();
		const row =
			(classroomId ? await classroomRepo.findById(db, classroomId) : undefined) ??
			(await classroomRepo.findFirstDemo(db));
		if (!row) throw notFound('Classroom');
		return row;
	},

	async get(classroomId: string): Promise<Classroom> {
		const db = getDb();
		const row = await classroomRepo.findById(db, classroomId);
		if (!row) throw notFound('Classroom');
		return toDto(db, row);
	},

	async join(code: string): Promise<Classroom> {
		const db = getDb();
		const row = await classroomRepo.findByCode(db, code.trim().toUpperCase());
		if (!row) throw new AppError(404, 'unknown_code', 'No classroom uses that code.');
		return toDto(db, row);
	},

	async update(
		classroomId: string,
		changes: Partial<
			Pick<ClassroomRow, 'name' | 'code' | 'cashMode' | 'taxRateBps' | 'defaultFloatCents'>
		>
	): Promise<Classroom> {
		const updated = await transaction(async (tx) => {
			if (changes.code) {
				const holder = await classroomRepo.findByCode(tx, changes.code);
				if (holder && holder.id !== classroomId) {
					throw conflict('code_taken', 'Another classroom already uses that code.');
				}
			}
			if (Object.keys(changes).length > 0) await classroomRepo.update(tx, classroomId, changes);
			return toDto(tx, (await classroomRepo.findById(tx, classroomId))!);
		});
		publish(classroomId, { type: 'settings' });
		return updated;
	},

	// ------------------------------------------------------------ roster
	async listStudents(classroomId: string): Promise<Student[]> {
		return classroomRepo.listStudents(getDb(), classroomId);
	},

	/** Sign-ins to print on the demo's PIN screen. Always empty for a real classroom. */
	async demoPins(classroomId: string): Promise<{ displayName: string; pin: string }[]> {
		const db = getDb();
		const classroom = await classroomRepo.findById(db, classroomId);
		if (!classroom?.isDemo) return [];
		const students = await classroomRepo.listStudents(db, classroomId);
		return [
			...students.slice(0, 6).map(({ displayName, pin }) => ({ displayName, pin })),
			{ displayName: 'Teacher (manager)', pin: classroom.managerPin }
		];
	},

	async addStudent(
		classroomId: string,
		input: { displayName: string; pin?: string | undefined }
	): Promise<Student> {
		return transaction(async (tx) => {
			const classroom = (await classroomRepo.findById(tx, classroomId))!;
			const pin = input.pin ?? (await pickFreePin(tx, classroom));
			await assertPinIsFree(tx, classroom, pin);
			await assertNameIsFree(tx, classroomId, input.displayName);
			return classroomRepo.insertStudent(tx, { classroomId, displayName: input.displayName, pin });
		});
	},

	async updateStudent(
		classroomId: string,
		studentId: string,
		changes: { displayName?: string | undefined; pin?: string | undefined }
	): Promise<Student> {
		return transaction(async (tx) => {
			const classroom = (await classroomRepo.findById(tx, classroomId))!;
			const student = await classroomRepo.findStudent(tx, classroomId, studentId);
			if (!student) throw notFound('Student');
			if (changes.pin) await assertPinIsFree(tx, classroom, changes.pin, studentId);
			if (changes.displayName) {
				await assertNameIsFree(tx, classroomId, changes.displayName, studentId);
			}
			if (changes.pin && changes.pin !== student.pin) {
				await classroomRepo.deleteStudentSessions(tx, studentId);
			}
			return classroomRepo.updateStudent(tx, studentId, {
				displayName: changes.displayName ?? student.displayName,
				pin: changes.pin ?? student.pin
			});
		});
	},

	async removeStudent(classroomId: string, studentId: string): Promise<void> {
		await transaction(async (tx) => {
			if (!(await classroomRepo.findStudent(tx, classroomId, studentId))) throw notFound('Student');
			await classroomRepo.deleteStudent(tx, studentId);
		});
	},

	// ------------------------------------------------------------ PINs and sessions
	async signInToPos(classroomId: string, attempt: PinAttempt) {
		const key = `${classroomId}:${attempt.client}`;
		assertCanTryPin(key);
		const db = getDb();
		const classroom = (await classroomRepo.findById(db, classroomId))!;
		const isManager = attempt.pin === classroom.managerPin;
		const student = isManager
			? undefined
			: await classroomRepo.findStudentByPin(db, classroomId, attempt.pin);
		if (!isManager && !student) {
			recordPinFailure(key);
			throw invalidPin('That PIN is not on the roster.');
		}
		const session = await createSession(
			classroomId,
			isManager ? 'manager' : 'server',
			student?.id ?? null
		);
		const user: PosUser = student
			? { role: 'server', studentId: student.id, displayName: student.displayName }
			: { role: 'manager', studentId: null, displayName: 'Manager' };
		return { ...session, user };
	},

	async signInTeacher(classroomId: string, attempt: PinAttempt) {
		await classroomService.verifyManagerPin(classroomId, attempt);
		return createSession(classroomId, 'teacher', null);
	},

	/** Guards voids, comps, discounts and the teacher console. */
	async verifyManagerPin(classroomId: string, attempt: PinAttempt): Promise<void> {
		const key = `${classroomId}:${attempt.client}`;
		assertCanTryPin(key);
		const classroom = await classroomRepo.findById(getDb(), classroomId);
		if (!classroom || classroom.managerPin !== attempt.pin) {
			recordPinFailure(key);
			throw invalidPin('That is not the manager PIN.');
		}
	},

	async findPosUser(classroomId: string, token: string | undefined): Promise<PosUser | null> {
		if (!token) return null;
		const db = getDb();
		const session = await classroomRepo.findSession(db, hashToken(token));
		if (!session || session.classroomId !== classroomId || session.expiresAt < new Date()) return null;
		if (session.role === 'manager') {
			return { role: 'manager', studentId: null, displayName: 'Manager' };
		}
		if (session.role !== 'server' || !session.studentId) return null;
		const student = await classroomRepo.findStudent(db, classroomId, session.studentId);
		return student
			? { role: 'server', studentId: student.id, displayName: student.displayName }
			: null;
	},

	async isTeacher(classroomId: string, token: string | undefined): Promise<boolean> {
		if (!token) return false;
		const session = await classroomRepo.findSession(getDb(), hashToken(token));
		return (
			session?.role === 'teacher' &&
			session.classroomId === classroomId &&
			session.expiresAt >= new Date()
		);
	},

	async signOut(token: string | undefined): Promise<void> {
		if (token) await transaction((tx) => classroomRepo.deleteSession(tx, hashToken(token)));
	}
};
