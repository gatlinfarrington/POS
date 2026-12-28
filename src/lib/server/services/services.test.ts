import { beforeEach, describe, expect, it } from 'vitest';
import type { MenuItem, Order, PosUser, RealtimeEvent } from '../../contracts/index.js';
import { calculateTip } from '../../domain/money.js';
import type { ScenarioSpec } from '../../domain/grading.js';
import { connect } from '../db/client.js';
import { getDb, prepareDatabase, useConnection } from '../db/index.js';
import { scenarioSeeds } from '../db/scenarios.js';
import { subscribe } from '../realtime/bus.js';
import { classroomRepo } from '../repositories/classroomRepo.js';
import { classroomService } from './classroomService.js';
import { kdsService } from './kdsService.js';
import { menuService } from './menuService.js';
import { orderService } from './orderService.js';
import { paymentService } from './paymentService.js';
import { scenarioService } from './scenarioService.js';
import { shiftService } from './shiftService.js';

let classroomId: string;
let maya: PosUser;
const client = 'test';
const approval = { pin: '9999', reason: 'Test', client };

beforeEach(async () => {
	useConnection(connect(':memory:'));
	await prepareDatabase();
	classroomId = (await classroomService.resolve(undefined)).id;
	maya = (await classroomService.signInToPos(classroomId, { pin: '1111', client })).user;
});

async function findItem(sku: string): Promise<MenuItem> {
	const menu = await menuService.getActive(classroomId);
	return menu.categories.flatMap((c) => c.items).find((item) => item.sku === sku)!;
}

async function add(order: Order, sku: string, options: { seat?: number; qty?: number; modifiers?: string[]; allergies?: ('nuts' | 'dairy' | 'gluten' | 'shellfish')[] } = {}) {
	const item = await findItem(sku);
	const names = options.modifiers ?? [];
	return orderService.addLine(classroomId, order.id, {
		menuItemId: item.id,
		qty: options.qty ?? 1,
		seat: options.seat ?? 0,
		optionIds: item.groups.flatMap((g) => g.options).filter((o) => names.includes(o.name)).map((o) => o.id),
		allergies: options.allergies ?? [],
		note: ''
	});
}

async function seat(tableNumber: number, partySize = 2) {
	const table = (await orderService.getFloor(classroomId)).find((t) => t.number === tableNumber)!;
	return orderService.create(classroomId, maya, { type: 'dine_in', tableId: table.id, partySize });
}

const tableStatus = async (number: number) =>
	(await orderService.getFloor(classroomId)).find((t) => t.number === number)!.status;

describe('seed', () => {
	it('is idempotent and prefills a working demo', async () => {
		await prepareDatabase();
		const students = await classroomService.listStudents(classroomId);
		expect(students.map((s) => s.pin)).toEqual(['1111', '2222', '3333']);
		expect((await menuService.list(classroomId)).map((m) => m.name)).toEqual([
			'Culinary Bistro',
			'Student Café',
			'Fast Casual'
		]);
		expect((await scenarioService.gradebook(classroomId)).length).toBe(4);
	});
});

describe('orders', () => {
	it('prices from the menu and enforces forced modifiers and 86', async () => {
		const order = await seat(1);
		await expect(add(order, 'b-burger', { modifiers: ['Medium'] })).rejects.toMatchObject({
			code: 'modifier_required'
		});
		await expect(add(order, 'b-trout', { modifiers: ['Fries'] })).rejects.toMatchObject({
			code: 'item_86'
		});
		const updated = await add(order, 'b-burger', { modifiers: ['Medium', 'Mac and cheese', 'Bacon'] });
		expect(updated.lines[0]!.unitPriceCents).toBe(1450 + 200 + 200);
		await expect(add(order, 'b-tea', { seat: 3 })).rejects.toMatchObject({ code: 'invalid_seat' });
	});

	it('locks fired items and needs a manager for voids', async () => {
		const order = await add(await seat(1), 'b-tea', { seat: 1 });
		const lineId = order.lines[0]!.id;
		await orderService.fire(classroomId, order.id);
		await expect(orderService.removeLine(classroomId, order.id, lineId)).rejects.toMatchObject({ code: 'line_locked' });
		await expect(orderService.updateLine(classroomId, order.id, lineId, { qty: 2 })).rejects.toMatchObject({ code: 'line_locked' });
		await expect(
			orderService.voidLine(classroomId, order.id, lineId, { ...approval, pin: '1111' })
		).rejects.toMatchObject({ code: 'invalid_pin', status: 403 });
		expect((await orderService.updateLine(classroomId, order.id, lineId, { seat: 2 })).lines[0]!.seat).toBe(2);
		const voided = await orderService.voidLine(classroomId, order.id, lineId, approval);
		expect(voided.totals.totalCents).toBe(0);
		expect((await kdsService.snapshot(classroomId)).active[0]!.lines[0]!.voided).toBe(true);
		await orderService.closeWithoutPayment(classroomId, order.id);
		expect(await tableStatus(1)).toBe('dirty');
	});

	it('will not seat the same table twice, even at once', async () => {
		const results = await Promise.allSettled([seat(5), seat(5)]);
		expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
	});

	it('transfers a table and its kitchen ticket', async () => {
		const order = await add(await seat(3), 'b-soup', { seat: 1 });
		await orderService.fire(classroomId, order.id);
		const target = (await orderService.getFloor(classroomId)).find((t) => t.number === 9)!;
		await orderService.transfer(classroomId, order.id, target.id);
		expect([await tableStatus(3), await tableStatus(9)]).toEqual(['dirty', 'fired']);
		expect((await kdsService.snapshot(classroomId)).active[0]!.tableNumber).toBe(9);
	});
});

describe('kitchen', () => {
	it('publishes only to its own classroom and drives table status', async () => {
		const other = await classroomService.join('cafe');
		const mine: RealtimeEvent[] = [];
		const theirs: RealtimeEvent[] = [];
		const stops = [
			subscribe(classroomId, (event) => mine.push(event)),
			subscribe(other.id, (event) => theirs.push(event))
		];
		const order = await add(await seat(6), 'b-soup', { seat: 1, allergies: ['nuts'] });
		await orderService.fire(classroomId, order.id);
		const fired = mine.find((event) => event.type === 'ticket');
		expect(fired).toMatchObject({ change: 'fired', ticket: { tableNumber: 6, lines: [{ allergies: ['nuts'] }] } });
		expect(theirs).toEqual([]);
		stops.forEach((stop) => stop());

		const ticket = (await kdsService.snapshot(classroomId)).active[0]!;
		await expect(kdsService.bump(other.id, ticket.id)).rejects.toMatchObject({ status: 404 });
		await kdsService.bump(classroomId, ticket.id);
		expect(await tableStatus(6)).toBe('ready');
		expect((await kdsService.recall(classroomId)).id).toBe(ticket.id);
		expect(await tableStatus(6)).toBe('fired');
	});
});

describe('payments and closeout', () => {
	it('keeps the drawer, sales and tenders in agreement', async () => {
		await classroomService.update(classroomId, { cashMode: 'test' });
		// 1450 + 295 = 1745, tax 141, total 1886.
		const order = await add(await seat(1), 'b-burger', { seat: 1, modifiers: ['Medium', 'Fries'] });
		await add(order, 'b-tea', { seat: 2 });
		await expect(
			paymentService.pay(classroomId, order.id, { method: 'cash', checkKey: 'all', tenderedCents: 2000 })
		).rejects.toMatchObject({ code: 'unsent_items' });
		await orderService.fire(classroomId, order.id);
		await expect(
			paymentService.pay(classroomId, order.id, { method: 'cash', checkKey: 'all', tenderedCents: 2000 })
		).rejects.toMatchObject({ code: 'change_required' });
		await expect(shiftService.close(classroomId, 'Maya', {})).rejects.toMatchObject({ code: 'open_checks' });
		const paid = await paymentService.pay(classroomId, order.id, {
			method: 'cash', checkKey: 'all', tenderedCents: 2000, changeGivenCents: 214
		});
		expect(paid.changeCorrect).toBe(false);
		expect(paid.payment.changeDueCents).toBe(114);
		expect(paid.order.status).toBe('closed');

		// Counter order, part cash and part card. 595 + 48 tax = 643.
		const counter = await add(
			await orderService.create(classroomId, maya, { type: 'counter' }), 'b-sorbet'
		);
		const partial = await paymentService.pay(classroomId, counter.id, { method: 'cash', checkKey: 'all', tenderedCents: 500 });
		expect(partial.order.status).toBe('open');
		await expect(add(counter, 'b-tea')).rejects.toMatchObject({ code: 'order_has_payments' });
		const rest = await paymentService.pay(classroomId, counter.id, { method: 'card', checkKey: 'all', entry: 'tap', tipCents: 107 });
		expect(rest.payment.amountCents).toBe(143);
		expect(rest.order.lines[0]!.status).toBe('fired');

		// Float 15000 + 1886 + 500 = 17386 expected, and $1.00 too much was handed back.
		const shift = await shiftService.close(classroomId, 'Maya', { hundreds: 1, fifties: 1, twenties: 1, ones: 2, quarters: 3, dimes: 1, pennies: 1 });
		expect(shift.report).toMatchObject({
			orderCount: 2,
			expectedCashCents: 17_386,
			countedCashCents: 17_286,
			varianceCents: -100,
			changeErrors: 1,
			changeErrorImpactCents: -100,
			cashSalesCents: 2386,
			cardSalesCents: 143,
			cardTipCents: 107
		});
		expect(shift.report!.netSalesCents + shift.report!.taxCents).toBe(shift.report!.totalCollectedCents);
		await expect(seat(2)).rejects.toMatchObject({ code: 'drawer_closed' });
	});

	it('resets the period but keeps the menu, gradebook and sales history', async () => {
		const paid = await add(await orderService.create(classroomId, maya, { type: 'counter' }), 'b-tea');
		await paymentService.pay(classroomId, paid.id, { method: 'card', checkKey: 'all', entry: 'chip', tipCents: 0 });
		const open = await add(await seat(4), 'b-soup', { seat: 1 });
		await orderService.fire(classroomId, open.id);
		const tea = await findItem('b-tea');
		await menuService.updateItem(classroomId, tea.id, { is86: true });

		await shiftService.resetPeriod(classroomId);

		expect((await orderService.getFloor(classroomId)).every((t) => t.status === 'available' && !t.order)).toBe(true);
		const kitchen = await kdsService.snapshot(classroomId);
		expect([...kitchen.active, ...kitchen.completed]).toEqual([]);
		expect((await findItem('b-tea')).is86).toBe(true);
		expect((await scenarioService.gradebook(classroomId)).length).toBe(4);
		const { open: shift, history } = await shiftService.overview(classroomId);
		expect(shift).toMatchObject({ openingFloatCents: 15_000, closedOrderCount: 0, openOrders: [] });
		expect(history[0]).toMatchObject({ status: 'reset', report: { orderCount: 1, varianceCents: null } });
	});
});

/** Plays a scenario through the real services exactly as its brief asks. */
async function playPerfectly(spec: ScenarioSpec): Promise<Order> {
	let order =
		spec.serviceType === 'counter'
			? await orderService.create(classroomId, maya, { type: 'counter' })
			: await seat(spec.tableNumber!, spec.partySize!);
	for (const item of spec.items) order = await add(order, item.sku, item);
	order = await orderService.fire(classroomId, order.id);
	for (const [index, item] of spec.items.entries()) {
		if (item.outcome === 'comped') {
			await orderService.compLine(classroomId, order.id, order.lines[index]!.id, true, approval);
		}
	}
	if (spec.discount) await orderService.applyDiscount(classroomId, order.id, spec.discount, approval);
	if (spec.split) await orderService.setSplit(classroomId, order.id, spec.split);
	for (const payment of spec.payments) {
		order = await orderService.get(classroomId, order.id);
		const check = order.checks.find((c) => c.dueCents > 0)!;
		if (payment.method === 'cash') {
			await paymentService.pay(classroomId, order.id, {
				method: 'cash',
				checkKey: check.key,
				tenderedCents: payment.tenderedCents!,
				changeGivenCents: Math.max(0, payment.tenderedCents! - check.dueCents)
			});
		} else {
			await paymentService.pay(classroomId, order.id, {
				method: 'card',
				checkKey: check.key,
				entry: 'tap',
				tipCents: calculateTip(check.netCents, payment.tipBps ?? 0)
			});
		}
	}
	return orderService.get(classroomId, order.id);
}

describe('scenarios', () => {
	it.each(scenarioSeeds)('$id can be completed for 100 points', async (seed) => {
		const menus = await menuService.list(classroomId);
		await menuService.activate(classroomId, menus.find((m) => m.templateKey === seed.templateKey)!.id);
		const run = await scenarioService.start(classroomId, maya, seed.id);
		const order = await playPerfectly(seed.spec);
		expect(order.status).toBe('closed');
		const graded = await scenarioService.submit(classroomId, maya, run.id);
		expect(graded.result!.criteria.filter((c) => !c.passed)).toEqual([]);
		expect(graded.result).toMatchObject({ score: 100, passed: true });
	});

	it('hides change during a run even when the class is in practice mode', async () => {
		await scenarioService.start(classroomId, maya, 'walk-up-exact-change');
		const order = await orderService.create(classroomId, maya, { type: 'counter' });
		expect(order.cashMode).toBe('test');
	});

	it('explains why a scenario cannot run', async () => {
		await menuService.updateItem(classroomId, (await findItem('b-tart')).id, { is86: true });
		await expect(scenarioService.start(classroomId, maya, 'walk-up-exact-change')).rejects.toThrow("86'd");
		await expect(scenarioService.start(classroomId, maya, 'cafe-morning-rush')).rejects.toThrow('Student Café');
	});

	it('exports the gradebook as CSV', async () => {
		const csv = await scenarioService.exportGradebook(classroomId);
		expect(csv.split('\r\n')[0]).toContain('"Student","Scenario"');
		expect(csv).toContain('"Diego L."');
		expect(csv).toContain('Flagged every allergy for the kitchen');
	});
});

describe('PINs', () => {
	it('rejects duplicates and signs a student out when their PIN changes', async () => {
		await expect(classroomService.addStudent(classroomId, { displayName: 'Kai', pin: '9999' })).rejects.toMatchObject({ code: 'pin_taken' });
		await expect(classroomService.addStudent(classroomId, { displayName: 'Kai', pin: '1111' })).rejects.toMatchObject({ code: 'pin_taken' });
		const { token } = await classroomService.signInToPos(classroomId, { pin: '1111', client });
		expect(await classroomService.findPosUser(classroomId, token)).toMatchObject({ displayName: 'Maya R.' });
		await classroomService.updateStudent(classroomId, maya.studentId!, { pin: '4321' });
		expect(await classroomService.findPosUser(classroomId, token)).toBeNull();
		expect(await classroomRepo.findStudentByPin(getDb(), classroomId, '4321')).toBeDefined();
	});

	it('stops guessing after repeated failures', async () => {
		const guess = () => classroomService.signInTeacher(classroomId, { pin: '0000', client: 'guesser' });
		for (let i = 0; i < 30; i += 1) await expect(guess()).rejects.toMatchObject({ code: 'invalid_pin' });
		await expect(guess()).rejects.toMatchObject({ status: 429 });
	});
});
