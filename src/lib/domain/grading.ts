import { formatCents, type BasisPoints, type Cents, type Discount } from './money.js';
import type { Allergen, LineStatus, OrderType, Split } from './order.js';

export interface ExpectedItem {
	sku: string;
	name: string;
	qty: number;
	/** Omit when the seat does not matter, as with counter orders. */
	seat?: number;
	modifiers: string[];
	allergies: Allergen[];
	/** The item has to end up comped or voided for the scenario to pass. */
	outcome?: 'comped' | 'voided';
}

export interface ExpectedPayment {
	method: 'cash' | 'card';
	/** Cash only: the bills the guest hands over. */
	tenderedCents?: Cents;
	/** Card only: tip as a share of the pre-tax check. */
	tipBps?: BasisPoints;
}

export interface ScenarioSpec {
	serviceType: OrderType;
	tableNumber?: number;
	partySize?: number;
	items: ExpectedItem[];
	discount?: Discount;
	split?: Split;
	payments: ExpectedPayment[];
}

export interface SubmittedOrder {
	serviceType: OrderType;
	tableNumber: number | null;
	partySize: number;
	lines: {
		sku: string | null;
		name: string;
		qty: number;
		seat: number;
		modifiers: string[];
		allergies: Allergen[];
		status: LineStatus;
		comped: boolean;
	}[];
	discount: Discount | null;
	split: Split;
	payments: {
		method: 'cash' | 'card';
		tenderedCents: Cents;
		tipCents: Cents;
		changeDueCents: Cents;
		changeGivenCents: Cents;
		/** Pre-tax amount of the guest check this payment settled. */
		checkNetCents: Cents;
	}[];
	paidInFull: boolean;
}

export type CriterionKey =
	| 'service'
	| 'items'
	| 'modifiers'
	| 'allergies'
	| 'adjustments'
	| 'discount'
	| 'split'
	| 'fired'
	| 'payment'
	| 'change';

export interface CriterionResult {
	key: CriterionKey;
	label: string;
	standard: string;
	points: number;
	passed: boolean;
	/** Missing a critical criterion fails the scenario whatever the score. */
	critical: boolean;
	expected: string;
	actual: string;
}

export interface GradeResult {
	score: number;
	passed: boolean;
	criteria: CriterionResult[];
}

export const PASSING_SCORE = 80;

const CRITERIA: Record<CriterionKey, { label: string; standard: string; points: number }> = {
	service: { label: 'Opened the right table or counter order', standard: 'AZ 11.6', points: 5 },
	items: { label: 'Rang in the correct items and seats', standard: 'AZ 11.6', points: 20 },
	modifiers: { label: 'Entered every modifier', standard: 'AZ 11.7', points: 15 },
	allergies: { label: 'Flagged every allergy for the kitchen', standard: 'AZ 3.4', points: 20 },
	adjustments: { label: 'Handled the comp or void', standard: 'AZ 11.6', points: 10 },
	discount: { label: 'Applied the correct discount', standard: 'AZ 11.6', points: 10 },
	split: { label: 'Split the check as asked', standard: 'AZ 11.6', points: 10 },
	fired: { label: 'Fired the order to the kitchen', standard: 'AZ 11.6', points: 10 },
	payment: { label: 'Took the right payment', standard: 'AZ 11.6', points: 15 },
	change: { label: 'Gave back exact change', standard: 'AZ 11.6', points: 15 }
};

const normalized = (values: readonly string[]) => [...values].sort().join('|');
const list = (values: readonly string[]) => (values.length ? values.join(', ') : 'none');

/** Expands quantities so 2x coffee equals two single coffees, which are both valid ways to ring it. */
function expand<T extends { qty: number }>(rows: readonly T[]): T[] {
	return rows.flatMap((row) => Array.from({ length: row.qty }, () => row));
}

type Line = SubmittedOrder['lines'][number];

/**
 * Pairs each expected item with the closest submitted line for the same dish, live lines first,
 * so one mistake is only marked wrong under the criterion it belongs to.
 */
function pairItems(spec: ScenarioSpec, order: SubmittedOrder) {
	const remaining = expand(order.lines);
	const similarity = (item: ExpectedItem, line: Line) =>
		(item.seat === undefined || item.seat === line.seat ? 4 : 0) +
		(normalized(item.modifiers) === normalized(line.modifiers) ? 2 : 0) +
		(normalized(item.allergies) === normalized(line.allergies) ? 2 : 0) +
		(matchesOutcome(item, line) ? 8 : 0);

	const pairs = expand(spec.items).map((item) => {
		let best = -1;
		remaining.forEach((line, index) => {
			if (line.sku !== item.sku) return;
			if (best < 0 || similarity(item, line) > similarity(item, remaining[best]!)) best = index;
		});
		const line = best < 0 ? null : remaining.splice(best, 1)[0]!;
		return { item, line };
	});
	return { pairs, extras: remaining.filter((line) => line.status !== 'voided') };
}

function matchesOutcome(item: ExpectedItem, line: Line): boolean {
	if (item.outcome === 'voided') return line.status === 'voided';
	if (item.outcome === 'comped') return line.comped && line.status !== 'voided';
	return !line.comped && line.status !== 'voided';
}

const describeDiscount = (discount: Discount | null | undefined) =>
	!discount
		? 'none'
		: discount.kind === 'percent'
			? `${discount.value / 100}%`
			: formatCents(discount.value);

const describeSplit = (split: Split) =>
	split.mode === 'none' ? 'one check' : split.mode === 'even' ? `${split.ways} even checks` : 'by seat';

const describeSeat = (seat: number | undefined) => (seat ? ` (seat ${seat})` : '');

function matchPayments(spec: ScenarioSpec, order: SubmittedOrder): boolean {
	if (!order.paidInFull || order.payments.length !== spec.payments.length) return false;
	const remaining = [...order.payments];
	return spec.payments.every((expected) => {
		const index = remaining.findIndex((actual) => {
			if (actual.method !== expected.method) return false;
			if (expected.tenderedCents !== undefined && actual.tenderedCents !== expected.tenderedCents)
				return false;
			if (expected.tipBps === undefined) return true;
			const target = (actual.checkNetCents * expected.tipBps) / 10_000;
			return Math.abs(actual.tipCents - target) <= 1;
		});
		if (index < 0) return false;
		remaining.splice(index, 1);
		return true;
	});
}

/** Grades one order against a scenario. Same input, same grade: no clocks, no randomness. */
export function gradeScenario(spec: ScenarioSpec, order: SubmittedOrder | null): GradeResult {
	const criteria: CriterionResult[] = [];
	const add = (
		key: CriterionKey,
		passed: boolean,
		expected: string,
		actual: string,
		critical = false
	) => criteria.push({ key, ...CRITERIA[key], passed, critical, expected, actual });

	const describeService = (type: OrderType, table?: number | null, party?: number) =>
		type === 'counter' ? 'Counter order' : `Table ${table ?? '?'}, party of ${party ?? '?'}`;
	const submitted: SubmittedOrder = order ?? {
		serviceType: spec.serviceType,
		tableNumber: null,
		partySize: 0,
		lines: [],
		discount: null,
		split: { mode: 'none' },
		payments: [],
		paidInFull: false
	};

	add(
		'service',
		order !== null &&
			order.serviceType === spec.serviceType &&
			(spec.tableNumber === undefined || order.tableNumber === spec.tableNumber) &&
			(spec.partySize === undefined || order.partySize === spec.partySize),
		describeService(spec.serviceType, spec.tableNumber, spec.partySize),
		order
			? describeService(order.serviceType, order.tableNumber, order.partySize)
			: 'No order was opened'
	);

	const { pairs, extras } = pairItems(spec, submitted);
	const itemProblems = [
		...pairs.flatMap(({ item, line }) => {
			if (!line) return [`missing ${item.name}${describeSeat(item.seat)}`];
			if (line.status === 'voided' && item.outcome !== 'voided') return [`${item.name} was voided`];
			if (item.seat !== undefined && item.seat !== line.seat)
				return [`${item.name} is on ${line.seat ? `seat ${line.seat}` : 'the shared table'}`];
			return [];
		}),
		...extras.map((line) => `extra ${line.name}`)
	];
	add(
		'items',
		itemProblems.length === 0,
		spec.items
			.map((item) => `${item.qty}× ${item.name}${describeSeat(item.seat)}`)
			.join(', '),
		itemProblems.length ? itemProblems.join('; ') : 'All items correct'
	);

	if (spec.items.some((item) => item.modifiers.length > 0)) {
		const wrong = pairs.filter(
			({ item, line }) => normalized(item.modifiers) !== normalized(line?.modifiers ?? [])
		);
		add(
			'modifiers',
			wrong.length === 0,
			spec.items
				.filter((item) => item.modifiers.length)
				.map((item) => `${item.name}: ${list(item.modifiers)}`)
				.join('; '),
			wrong.length
				? wrong.map(({ item, line }) => `${item.name}: ${line ? list(line.modifiers) : 'not rung'}`).join('; ')
				: 'All modifiers correct'
		);
	}

	const expectsAllergy = spec.items.some((item) => item.allergies.length > 0);
	const falseAlarm = submitted.lines.some(
		(line) => line.status !== 'voided' && line.allergies.length > 0
	);
	if (expectsAllergy || falseAlarm) {
		const wrong = pairs.filter(
			({ item, line }) => normalized(item.allergies) !== normalized(line?.allergies ?? [])
		);
		const extraFlags = extras.filter((line) => line.allergies.length > 0);
		add(
			'allergies',
			wrong.length === 0 && extraFlags.length === 0,
			expectsAllergy
				? spec.items
						.filter((item) => item.allergies.length)
						.map((item) => `${item.name}: ${list(item.allergies)}`)
						.join('; ')
				: 'No allergy flags',
			wrong.length || extraFlags.length
				? [
						...wrong.map(({ item, line }) => `${item.name}: ${list(line?.allergies ?? [])}`),
						...extraFlags.map((line) => `${line.name}: ${list(line.allergies)}`)
					].join('; ')
				: 'All allergies flagged',
			expectsAllergy
		);
	}

	const adjusted = spec.items.filter((item) => item.outcome);
	const strayComps = submitted.lines.some((line) => line.comped && line.status !== 'voided');
	if (adjusted.length || strayComps) {
		const wrong = pairs.filter(({ item, line }) =>
			line ? !matchesOutcome(item, line) : item.outcome !== undefined
		);
		add(
			'adjustments',
			wrong.length === 0,
			adjusted.length
				? adjusted.map((item) => `${item.name} ${item.outcome}`).join(', ')
				: 'No comps or voids',
			wrong.length
				? wrong
						.map(({ item, line }) => {
							const state = !line
								? 'not rung'
								: line.status === 'voided'
									? 'voided'
									: line.comped
										? 'comped'
										: 'charged';
							return `${item.name} ${state}`;
						})
						.join(', ')
				: 'Handled correctly'
		);
	}

	if (spec.discount || submitted.discount) {
		add(
			'discount',
			spec.discount?.kind === submitted.discount?.kind &&
				spec.discount?.value === submitted.discount?.value,
			describeDiscount(spec.discount),
			describeDiscount(submitted.discount)
		);
	}

	const expectedSplit: Split = spec.split ?? { mode: 'none' };
	if (expectedSplit.mode !== 'none' || submitted.split.mode !== 'none') {
		add(
			'split',
			describeSplit(expectedSplit) === describeSplit(submitted.split),
			describeSplit(expectedSplit),
			describeSplit(submitted.split)
		);
	}

	const unsent = submitted.lines.filter((line) => line.status === 'pending');
	add(
		'fired',
		submitted.lines.length > 0 && unsent.length === 0,
		'Every item sent to the kitchen',
		submitted.lines.length === 0
			? 'Nothing was fired'
			: unsent.length
				? `${unsent.length} item(s) never sent`
				: 'All items sent'
	);

	add(
		'payment',
		matchPayments(spec, submitted),
		spec.payments
			.map((p) =>
				p.method === 'cash'
					? `cash${p.tenderedCents === undefined ? '' : ` ${formatCents(p.tenderedCents)}`}`
					: `card${p.tipBps === undefined ? '' : `, ${p.tipBps / 100}% tip`}`
			)
			.join(' + '),
		submitted.payments.length
			? submitted.payments
					.map((p) =>
						p.method === 'cash'
							? `cash ${formatCents(p.tenderedCents)}`
							: `card, ${formatCents(p.tipCents)} tip`
					)
					.join(' + ') + (submitted.paidInFull ? '' : ' (balance still due)')
			: 'No payment taken'
	);

	if (spec.payments.some((payment) => payment.method === 'cash')) {
		const cash = submitted.payments.filter((payment) => payment.method === 'cash');
		const wrong = cash.filter((payment) => payment.changeGivenCents !== payment.changeDueCents);
		add(
			'change',
			cash.length > 0 && wrong.length === 0,
			cash.length ? cash.map((p) => formatCents(p.changeDueCents)).join(', ') : 'Exact change',
			cash.length ? cash.map((p) => formatCents(p.changeGivenCents)).join(', ') : 'No cash taken'
		);
	}

	const possible = criteria.reduce((sum, criterion) => sum + criterion.points, 0);
	const earned = criteria.reduce((sum, c) => sum + (c.passed ? c.points : 0), 0);
	const score = Math.round((earned / possible) * 100);
	return {
		score,
		passed: score >= PASSING_SCORE && criteria.every((c) => c.passed || !c.critical),
		criteria
	};
}

export interface MasteryAttempt {
	studentName: string;
	scenarioId: string;
	score: number;
	passed: boolean;
}

export interface MasteryCell {
	attempts: number;
	bestScore: number;
	passed: boolean;
}

/** One row per student with their best attempt at each scenario. A pass beats any higher failing score. */
export function summarizeMastery(
	students: readonly string[],
	attempts: readonly MasteryAttempt[]
): { studentName: string; cells: Record<string, MasteryCell> }[] {
	const names = [...new Set([...students, ...attempts.map((attempt) => attempt.studentName)])];
	return names.map((studentName) => {
		const cells: Record<string, MasteryCell> = {};
		for (const attempt of attempts) {
			if (attempt.studentName !== studentName) continue;
			const cell = cells[attempt.scenarioId];
			const better =
				!cell ||
				Number(attempt.passed) > Number(cell.passed) ||
				(attempt.passed === cell.passed && attempt.score > cell.bestScore);
			cells[attempt.scenarioId] = {
				attempts: (cell?.attempts ?? 0) + 1,
				bestScore: better ? attempt.score : cell.bestScore,
				passed: better ? attempt.passed : cell.passed
			};
		}
		return { studentName, cells };
	});
}
