import type { Menu, PosUser, Scenario, ScenarioRun } from '../../contracts/index.js';
import { gradeScenario, type ScenarioSpec, type SubmittedOrder } from '../../domain/grading.js';
import { formatDateTime } from '../../domain/time.js';
import { toCsv } from '../../domain/csv.js';
import { brand } from '../../config/brand.js';
import { getDb, transaction, type Db } from '../db/index.js';
import { menuRepo } from '../repositories/menuRepo.js';
import { scenarioRepo, type RunRow, type ScenarioRow } from '../repositories/scenarioRepo.js';
import { AppError, conflict, notFound } from './errors.js';
import { loadActiveMenu } from './menuService.js';
import { discountOf, loadOrder, priceOrder, splitOf } from './orderAggregate.js';

function toRunDto(run: RunRow, scenario: ScenarioRow | undefined): ScenarioRun {
	return {
		...run,
		scenarioTitle: scenario?.title ?? 'Retired scenario',
		startedAt: run.startedAt.toISOString(),
		gradedAt: run.gradedAt?.toISOString() ?? null
	};
}

/** A teacher's menu edits can make a scenario impossible to complete. Say why instead of failing a student. */
function unavailableReason(scenario: ScenarioRow, menu: Menu, menuName: string): string | null {
	if (menu.templateKey !== scenario.templateKey) return `Needs the ${menuName} menu.`;
	const items = menu.categories.flatMap((category) => category.items);
	for (const expected of scenario.spec.items) {
		const item = items.find((candidate) => candidate.sku === expected.sku);
		if (!item) return `${expected.name} was removed from the menu.`;
		if (item.is86) return `${item.name} is 86'd.`;
		const options = new Set(item.groups.flatMap((group) => group.options.map((o) => o.name)));
		const missing = expected.modifiers.find((modifier) => !options.has(modifier));
		if (missing) return `${item.name} no longer offers "${missing}".`;
		const unlisted = item.groups.find(
			(group) =>
				group.required && !group.options.some((option) => expected.modifiers.includes(option.name))
		);
		if (unlisted) return `${item.name} now requires a choice for ${unlisted.name}.`;
	}
	return null;
}

async function describeScenarios(db: Db, classroomId: string): Promise<Scenario[]> {
	const menu = await loadActiveMenu(db, classroomId);
	const names = new Map(
		(await menuRepo.listMenus(db, classroomId)).map((m) => [m.templateKey, m.name])
	);
	return (await scenarioRepo.list(db)).map((scenario) => {
		const menuName = names.get(scenario.templateKey) ?? scenario.templateKey;
		return {
			...scenario,
			menuName,
			serviceType: scenario.spec.serviceType,
			unavailableReason: unavailableReason(scenario, menu, menuName)
		};
	});
}

async function readSubmission(db: Db, run: RunRow): Promise<SubmittedOrder | null> {
	if (!run.orderId) return null;
	const aggregate = await loadOrder(db, run.classroomId, run.orderId);
	const { row, lines, payments } = aggregate;
	const { checks } = priceOrder(aggregate);
	return {
		serviceType: row.type,
		tableNumber: row.tableNumber,
		partySize: row.partySize,
		lines: lines.map((line) => ({
			...line,
			modifiers: line.modifiers.map((modifier) => modifier.name)
		})),
		discount: discountOf(row),
		split: splitOf(row),
		payments: payments.map((payment) => ({
			...payment,
			checkNetCents: checks.find((check) => check.key === payment.checkKey)?.netCents ?? 0
		})),
		paidInFull: row.status === 'closed'
	};
}

async function ownRun(db: Db, classroomId: string, user: PosUser, runId: string): Promise<RunRow> {
	const run = await scenarioRepo.findRun(db, classroomId, runId);
	if (!run || run.studentId !== user.studentId) throw notFound('Scenario run');
	if (run.status !== 'in_progress') throw conflict('run_finished', 'This scenario is already finished.');
	return run;
}

export const scenarioService = {
	list: (classroomId: string): Promise<Scenario[]> => describeScenarios(getDb(), classroomId),

	async activeRun(classroomId: string, user: PosUser): Promise<ScenarioRun | null> {
		if (!user.studentId) return null;
		const db = getDb();
		const run = await scenarioRepo.findActiveRun(db, classroomId, user.studentId);
		return run ? toRunDto(run, await scenarioRepo.find(db, run.scenarioId)) : null;
	},

	/** Starts an attempt. The student's next order is the one that gets graded. */
	async start(classroomId: string, user: PosUser, scenarioId: string): Promise<ScenarioRun> {
		const { studentId } = user;
		if (!studentId) {
			throw new AppError(403, 'student_only', 'Sign in with a student PIN to run a scenario.');
		}
		return transaction(async (tx) => {
			const scenario = (await describeScenarios(tx, classroomId)).find((s) => s.id === scenarioId);
			if (!scenario) throw notFound('Scenario');
			if (scenario.unavailableReason) {
				throw conflict('scenario_unavailable', scenario.unavailableReason);
			}
			const active = await scenarioRepo.findActiveRun(tx, classroomId, studentId);
			if (active) await scenarioRepo.updateRun(tx, active.id, { status: 'abandoned' });
			const run = await scenarioRepo.insertRun(tx, {
				classroomId,
				scenarioId,
				studentId,
				studentName: user.displayName
			});
			return toRunDto(run, await scenarioRepo.find(tx, scenarioId));
		});
	},

	async submit(classroomId: string, user: PosUser, runId: string): Promise<ScenarioRun> {
		return transaction(async (tx) => {
			const run = await ownRun(tx, classroomId, user, runId);
			const scenario = (await scenarioRepo.find(tx, run.scenarioId))!;
			const spec: ScenarioSpec = scenario.spec;
			const graded = await scenarioRepo.updateRun(tx, run.id, {
				status: 'graded',
				result: gradeScenario(spec, await readSubmission(tx, run)),
				gradedAt: new Date()
			});
			return toRunDto(graded, scenario);
		});
	},

	async abandon(classroomId: string, user: PosUser, runId: string): Promise<void> {
		await transaction(async (tx) => {
			const run = await ownRun(tx, classroomId, user, runId);
			await scenarioRepo.updateRun(tx, run.id, { status: 'abandoned' });
		});
	},

	async gradebook(classroomId: string): Promise<ScenarioRun[]> {
		const db = getDb();
		const scenarios = new Map((await scenarioRepo.list(db)).map((s) => [s.id, s]));
		return (await scenarioRepo.listRuns(db, classroomId, 'graded')).map((run) =>
			toRunDto(run, scenarios.get(run.scenarioId))
		);
	},

	async exportGradebook(classroomId: string): Promise<string> {
		const scenarios = new Map((await scenarioRepo.list(getDb())).map((s) => [s.id, s]));
		const runs = await scenarioService.gradebook(classroomId);
		return toCsv([
			['Student', 'Scenario', 'Level', 'Standards', 'Score', 'Result', 'Missed criteria', 'Graded at'],
			...runs.map((run) => {
				const scenario = scenarios.get(run.scenarioId);
				return [
					run.studentName,
					run.scenarioTitle,
					scenario?.level ?? '',
					scenario?.standards.join('; ') ?? '',
					String(run.result?.score ?? 0),
					run.result?.passed ? 'Pass' : 'Not yet',
					run.result?.criteria.filter((c) => !c.passed).map((c) => c.label).join('; ') ?? '',
					run.gradedAt ? formatDateTime(run.gradedAt, brand.timeZone) : ''
				];
			})
		]);
	}
};
