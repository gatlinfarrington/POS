import { describe, expect, it } from 'vitest';
import { gradeScenario, summarizeMastery, type ScenarioSpec, type SubmittedOrder } from './grading.js';

const spec: ScenarioSpec = {
	serviceType: 'dine_in',
	tableNumber: 4,
	partySize: 2,
	items: [
		{ sku: 'burger', name: 'Burger', qty: 1, seat: 1, modifiers: ['Medium', 'Fries'], allergies: [] },
		{ sku: 'salad', name: 'Salad', qty: 1, seat: 2, modifiers: [], allergies: ['nuts'] }
	],
	discount: { kind: 'percent', value: 1500 },
	split: { mode: 'even', ways: 2 },
	payments: [{ method: 'cash', tenderedCents: 4000 }, { method: 'card', tipBps: 2000 }]
};

const perfect = (): SubmittedOrder => ({
	serviceType: 'dine_in',
	tableNumber: 4,
	partySize: 2,
	lines: [
		{ sku: 'burger', name: 'Burger', qty: 1, seat: 1, modifiers: ['Fries', 'Medium'], allergies: [], status: 'fired', comped: false },
		{ sku: 'salad', name: 'Salad', qty: 1, seat: 2, modifiers: [], allergies: ['nuts'], status: 'fired', comped: false }
	],
	discount: { kind: 'percent', value: 1500 },
	split: { mode: 'even', ways: 2 },
	payments: [
		{ method: 'cash', tenderedCents: 4000, tipCents: 0, changeDueCents: 2612, changeGivenCents: 2612, checkNetCents: 1278 },
		{ method: 'card', tenderedCents: 1643, tipCents: 256, changeDueCents: 0, changeGivenCents: 0, checkNetCents: 1277 }
	],
	paidInFull: true
});

const failed = (order: SubmittedOrder | null, using = spec) =>
	gradeScenario(using, order).criteria.filter((c) => !c.passed).map((c) => c.key);

describe('gradeScenario', () => {
	it('gives a perfect order 100', () => {
		const result = gradeScenario(spec, perfect());
		expect(result.score).toBe(100);
		expect(result.passed).toBe(true);
		expect(result).toEqual(gradeScenario(spec, perfect()));
	});

	it('fails a missed allergy even with a passing score', () => {
		const order = perfect();
		order.lines[1]!.allergies = [];
		const result = gradeScenario(spec, order);
		expect(failed(order)).toEqual(['allergies']);
		expect(result.score).toBeGreaterThanOrEqual(80);
		expect(result.passed).toBe(false);
	});

	it('marks one mistake under one criterion', () => {
		const wrongModifier = perfect();
		wrongModifier.lines[0]!.modifiers = ['Well done', 'Fries'];
		expect(failed(wrongModifier)).toEqual(['modifiers']);

		const wrongSeat = perfect();
		wrongSeat.lines[0]!.seat = 2;
		expect(failed(wrongSeat)).toEqual(['items']);

		const wrongDiscount = perfect();
		wrongDiscount.discount = { kind: 'percent', value: 1000 };
		expect(failed(wrongDiscount)).toEqual(['discount']);

		const wrongSplit = perfect();
		wrongSplit.split = { mode: 'even', ways: 3 };
		expect(failed(wrongSplit)).toEqual(['split']);

		const offByAPenny = perfect();
		offByAPenny.payments[0]!.changeGivenCents = 2611;
		expect(failed(offByAPenny)).toEqual(['change']);

		const wrongTip = perfect();
		wrongTip.payments[1]!.tipCents = 192;
		expect(failed(wrongTip)).toEqual(['payment']);
	});

	it('catches missing, extra and unsent items', () => {
		const missing = perfect();
		missing.lines.pop();
		expect(failed(missing)).toEqual(['items', 'allergies']);

		const extra = perfect();
		extra.lines.push({ ...extra.lines[0]!, sku: 'cake', name: 'Cake' });
		expect(failed(extra)).toEqual(['items']);

		const unsent = perfect();
		unsent.lines[0]!.status = 'pending';
		expect(failed(unsent)).toEqual(['fired']);
	});

	it('forgives a mistake the student voided and rang again', () => {
		const order = perfect();
		order.lines.unshift({ ...order.lines[0]!, modifiers: ['Rare', 'Fries'], status: 'voided' });
		expect(gradeScenario(spec, order).score).toBe(100);
	});

	it('penalizes an allergy flag nobody asked for', () => {
		const counter: ScenarioSpec = {
			serviceType: 'counter',
			items: [{ sku: 'latte', name: 'Latte', qty: 2, modifiers: [], allergies: [] }],
			payments: [{ method: 'cash', tenderedCents: 2000 }]
		};
		const order: SubmittedOrder = {
			serviceType: 'counter',
			tableNumber: null,
			partySize: 1,
			lines: [{ sku: 'latte', name: 'Latte', qty: 2, seat: 0, modifiers: [], allergies: [], status: 'fired', comped: false }],
			discount: null,
			split: { mode: 'none' },
			payments: [{ method: 'cash', tenderedCents: 2000, tipCents: 0, changeDueCents: 914, changeGivenCents: 914, checkNetCents: 1000 }],
			paidInFull: true
		};
		expect(gradeScenario(counter, order).score).toBe(100);
		order.lines[0]!.allergies = ['dairy'];
		expect(failed(order, counter)).toEqual(['allergies']);
	});

	it('requires the comp to be on the right item', () => {
		const compSpec: ScenarioSpec = {
			...spec,
			items: [{ ...spec.items[0]!, outcome: 'comped' }, spec.items[1]!]
		};
		const order = perfect();
		expect(failed(order, compSpec)).toEqual(['adjustments']);
		order.lines[0]!.comped = true;
		expect(failed(order, compSpec)).toEqual([]);
		order.lines[1]!.comped = true;
		expect(failed(order, compSpec)).toEqual(['adjustments']);
	});

	it('scores an abandoned scenario at zero', () => {
		const result = gradeScenario(spec, null);
		expect(result.score).toBe(0);
		expect(result.passed).toBe(false);
	});
});

describe('summarizeMastery', () => {
	it('keeps the best attempt and lists students with none', () => {
		const rows = summarizeMastery(
			['Maya', 'Diego'],
			[
				{ studentName: 'Maya', scenarioId: 'a', score: 85, passed: false },
				{ studentName: 'Maya', scenarioId: 'a', score: 82, passed: true },
				{ studentName: 'Maya', scenarioId: 'a', score: 60, passed: false },
				{ studentName: 'Former student', scenarioId: 'b', score: 100, passed: true }
			]
		);
		expect(rows).toEqual([
			{ studentName: 'Maya', cells: { a: { attempts: 3, bestScore: 82, passed: true } } },
			{ studentName: 'Diego', cells: {} },
			{ studentName: 'Former student', cells: { b: { attempts: 1, bestScore: 100, passed: true } } }
		]);
	});
});
