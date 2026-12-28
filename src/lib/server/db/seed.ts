import { classroomRepo } from '../repositories/classroomRepo.js';
import { menuRepo } from '../repositories/menuRepo.js';
import { orderRepo } from '../repositories/orderRepo.js';
import { scenarioRepo } from '../repositories/scenarioRepo.js';
import { shiftRepo } from '../repositories/shiftRepo.js';
import { gradeScenario, type ScenarioSpec, type SubmittedOrder } from '../../domain/grading.js';
import type { Db } from './client.js';
import { scenarioSeeds } from './scenarios.js';
import { menuTemplates } from './templates.js';

export const DEMO_MANAGER_PIN = '9999';
const TAX_RATE_BPS = 810;
const DEFAULT_FLOAT_CENTS = 15_000;
const TABLE_SEATS = [2, 2, 4, 2, 4, 4, 2, 6, 4, 4, 6, 8];

const demoClassrooms = [
	{
		name: 'Saguaro High Culinary Bistro',
		code: 'BISTRO',
		menu: 'bistro',
		students: [
			{ displayName: 'Maya R.', pin: '1111' },
			{ displayName: 'Diego L.', pin: '2222' },
			{ displayName: 'Ava T.', pin: '3333' }
		]
	},
	{
		name: 'Ocotillo High Student Café',
		code: 'CAFE',
		menu: 'cafe',
		students: [
			{ displayName: 'Noah B.', pin: '1111' },
			{ displayName: 'Lena S.', pin: '2222' },
			{ displayName: 'Omar K.', pin: '3333' }
		]
	}
];

/** Creates everything a classroom needs to open: three menus, 12 tables and a counted drawer. */
async function createClassroom(db: Db, demo: (typeof demoClassrooms)[number], createdAt: Date) {
	const classroom = await classroomRepo.insert(db, {
		name: demo.name,
		code: demo.code,
		managerPin: DEMO_MANAGER_PIN,
		taxRateBps: TAX_RATE_BPS,
		defaultFloatCents: DEFAULT_FLOAT_CENTS,
		isDemo: true,
		createdAt
	});

	for (const template of menuTemplates) {
		const menu = await menuRepo.insertMenu(db, {
			classroomId: classroom.id,
			templateKey: template.key,
			name: template.name,
			description: template.description
		});
		if (template.key === demo.menu) {
			await classroomRepo.update(db, classroom.id, { activeMenuId: menu.id });
		}
		for (const [categoryPosition, category] of template.categories.entries()) {
			const { id: categoryId } = await menuRepo.insertCategory(db, {
				menuId: menu.id,
				name: category.name,
				position: categoryPosition
			});
			for (const [position, item] of category.items.entries()) {
				const { groups, is86 = false, ...values } = item;
				const row = await menuRepo.insertItem(db, { ...values, is86, categoryId, position });
				await menuRepo.replaceGroups(
					db,
					row.id,
					groups.map((group) => ({
						...group,
						options: group.options.map(([name, priceCents]) => ({ name, priceCents }))
					}))
				);
			}
		}
	}

	await orderRepo.insertTables(
		db,
		TABLE_SEATS.map((seats, index) => ({ classroomId: classroom.id, number: index + 1, seats }))
	);
	await shiftRepo.open(db, classroom.id, DEFAULT_FLOAT_CENTS);

	const roster = [];
	for (const [index, student] of demo.students.entries()) {
		roster.push(
			await classroomRepo.insertStudent(db, {
				...student,
				classroomId: classroom.id,
				createdAt: new Date(createdAt.getTime() + index)
			})
		);
	}
	return { classroom, roster };
}

/** An order that follows the scenario exactly, with a pre-tax check of $15.00 per payment. */
function perfectOrder(spec: ScenarioSpec): SubmittedOrder {
	return {
		serviceType: spec.serviceType,
		tableNumber: spec.tableNumber ?? null,
		partySize: spec.partySize ?? 1,
		lines: spec.items.map((item) => ({
			...item,
			seat: item.seat ?? 0,
			status: item.outcome === 'voided' ? 'voided' : 'fired',
			comped: item.outcome === 'comped'
		})),
		discount: spec.discount ?? null,
		split: spec.split ?? { mode: 'none' },
		payments: spec.payments.map((payment) => ({
			method: payment.method,
			tenderedCents: payment.tenderedCents ?? 1500,
			tipCents: Math.round((1500 * (payment.tipBps ?? 0)) / 10_000),
			changeDueCents: payment.method === 'cash' ? 378 : 0,
			changeGivenCents: payment.method === 'cash' ? 378 : 0,
			checkNetCents: 1500
		})),
		paidInFull: true
	};
}

/** Sample gradebook history so the teacher console has something to show. Graded by the real grader. */
async function seedGradebook(
	db: Db,
	classroomId: string,
	roster: { id: string; displayName: string }[],
	now: Date
) {
	const attempts: { student: number; scenario: string; mistake?: (order: SubmittedOrder) => void }[] = [
		{ student: 0, scenario: 'walk-up-exact-change' },
		{
			student: 0,
			scenario: 'table-4-nut-allergy',
			mistake: (order) => {
				order.lines[1]!.allergies = [];
			}
		},
		{
			student: 1,
			scenario: 'walk-up-exact-change',
			mistake: (order) => {
				order.payments[0]!.changeGivenCents += 100;
			}
		},
		{ student: 1, scenario: 'table-7-manager-comp' }
	];
	for (const [index, attempt] of attempts.entries()) {
		const seed = scenarioSeeds.find((scenario) => scenario.id === attempt.scenario)!;
		const student = roster[attempt.student]!;
		const order = structuredClone(perfectOrder(seed.spec));
		attempt.mistake?.(order);
		const gradedAt = new Date(now.getTime() - (attempts.length - index) * 26 * 60 * 60 * 1000);
		await scenarioRepo.insertRun(db, {
			classroomId,
			scenarioId: seed.id,
			studentId: student.id,
			studentName: student.displayName,
			status: 'graded',
			result: gradeScenario(seed.spec, order),
			startedAt: new Date(gradedAt.getTime() - 6 * 60 * 1000),
			gradedAt
		});
	}
}

/** Idempotent: scenario text is refreshed, and the demo classrooms are only created once. */
export async function seed(db: Db): Promise<void> {
	for (const [position, scenario] of scenarioSeeds.entries()) {
		await scenarioRepo.upsert(db, { ...scenario, position });
	}
	if (await classroomRepo.findFirstDemo(db)) return;

	const now = new Date();
	for (const [index, demo] of demoClassrooms.entries()) {
		const createdAt = new Date(now.getTime() + index * 1000);
		const { classroom, roster } = await createClassroom(db, demo, createdAt);
		if (demo.menu === 'bistro') await seedGradebook(db, classroom.id, roster, now);
	}
}
