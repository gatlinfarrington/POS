import type {
	AddLineRequest,
	FloorTable,
	KitchenTicket,
	Order,
	OrderSummary,
	PosUser,
	RealtimeEvent,
	UpdateLineRequest
} from '../../contracts/index.js';
import type { Discount } from '../../domain/money.js';
import type { Split } from '../../domain/order.js';
import { getDb, transaction, type Db } from '../db/index.js';
import type { LineModifier } from '../db/schema.js';
import { publish } from '../realtime/bus.js';
import { classroomRepo } from '../repositories/classroomRepo.js';
import { menuRepo, type GroupRow } from '../repositories/menuRepo.js';
import { orderRepo, type LineRow, type OrderRow } from '../repositories/orderRepo.js';
import { scenarioRepo } from '../repositories/scenarioRepo.js';
import { shiftRepo } from '../repositories/shiftRepo.js';
import { classroomService, type PinAttempt } from './classroomService.js';
import { AppError, conflict, notFound } from './errors.js';
import { activeMenuId } from './menuService.js';
import {
	assertEditable,
	assertOpen,
	closeOrder,
	firePending,
	loadOrder,
	loadTicketDto,
	priceOrder,
	toOrderDto,
	type OrderAggregate
} from './orderAggregate.js';

export interface Approval extends PinAttempt {
	reason: string;
}

const activeLines = (lines: LineRow[]) => lines.filter((line) => line.status !== 'voided');

/** Checks the student's choices against the menu's rules and prices them from the database. */
function resolveModifiers(groups: GroupRow[], optionIds: string[]): LineModifier[] {
	const chosen = new Set(optionIds);
	const modifiers = groups.flatMap((group) => {
		const picked = group.options.filter((option) => chosen.has(option.id));
		if (group.required && picked.length === 0) {
			throw new AppError(400, 'modifier_required', `Choose an option for ${group.name}.`);
		}
		if (picked.length > group.maxSelect) {
			throw new AppError(
				400,
				'too_many_modifiers',
				`Choose no more than ${group.maxSelect} for ${group.name}.`
			);
		}
		return picked.map((option) => ({
			optionId: option.id,
			group: group.name,
			name: option.name,
			priceCents: option.priceCents
		}));
	});
	if (modifiers.length !== chosen.size) {
		throw new AppError(400, 'unknown_modifier', 'The menu changed. Pick the options again.');
	}
	return modifiers;
}

const priceWith = (base: number, modifiers: LineModifier[]) =>
	base + modifiers.reduce((sum, modifier) => sum + modifier.priceCents, 0);

function assertSeat(row: OrderRow, seat: number): void {
	const highest = row.type === 'counter' ? 0 : row.partySize;
	if (seat > highest) throw new AppError(400, 'invalid_seat', 'That seat is not on this check.');
}

function findLine(aggregate: OrderAggregate, lineId: string): LineRow {
	const line = aggregate.lines.find((candidate) => candidate.id === lineId);
	if (!line) throw notFound('Item');
	return line;
}

/**
 * Loads an order, applies a change in one transaction, and tells the classroom's screens about it
 * once the change is saved.
 */
async function change(
	classroomId: string,
	orderId: string,
	work: (tx: Db, aggregate: OrderAggregate) => Promise<RealtimeEvent[] | void>
): Promise<Order> {
	const { order, events } = await transaction(async (tx) => {
		const events = (await work(tx, await loadOrder(tx, classroomId, orderId))) ?? [];
		return { order: toOrderDto(await loadOrder(tx, classroomId, orderId)), events };
	});
	publish(classroomId, ...events, { type: 'floor' });
	return order;
}

const ticketEvent = (
	ticket: KitchenTicket,
	change: 'fired' | 'updated'
): RealtimeEvent => ({ type: 'ticket', ticket, change });

/** Keeps the kitchen's copy of an already-fired line in step with the check. */
async function ticketUpdates(tx: Db, classroomId: string, ticketIds: (string | null)[]) {
	const events: RealtimeEvent[] = [];
	for (const id of new Set(ticketIds)) {
		if (id) events.push(ticketEvent(await loadTicketDto(tx, classroomId, id), 'updated'));
	}
	return events;
}

export const orderService = {
	async getFloor(classroomId: string): Promise<FloorTable[]> {
		const db = getDb();
		const tables = await orderRepo.listTables(db, classroomId);
		const orders = await orderRepo.listOrders(db, classroomId, { status: 'open', type: 'dine_in' });
		const lines = await orderRepo.listLines(
			db,
			orders.map((order) => order.id)
		);
		return tables.map((table) => {
			const order = orders.find((candidate) => candidate.tableId === table.id);
			return {
				...table,
				order: order
					? {
							...order,
							openedAt: order.createdAt.toISOString(),
							totalCents: priceOrder({
								row: order,
								lines: lines.filter((line) => line.orderId === order.id),
								payments: []
							}).totals.totalCents
						}
					: null
			};
		});
	},

	async list(
		classroomId: string,
		filter: { status: 'open' | 'closed'; type?: 'dine_in' | 'counter' | undefined }
	): Promise<OrderSummary[]> {
		const db = getDb();
		const shift = await shiftRepo.findOpen(db, classroomId);
		if (!shift) return [];
		const orders = await orderRepo.listOrders(db, classroomId, {
			status: filter.status,
			...(filter.type ? { type: filter.type } : {}),
			shiftId: shift.id
		});
		const lines = await orderRepo.listLines(
			db,
			orders.map((order) => order.id)
		);
		return orders.map((order) => {
			const own = lines.filter((line) => line.orderId === order.id);
			return {
				...order,
				createdAt: order.createdAt.toISOString(),
				itemCount: activeLines(own).reduce((sum, line) => sum + line.qty, 0),
				totalCents: priceOrder({ row: order, lines: own, payments: [] }).totals.totalCents
			};
		});
	},

	async get(classroomId: string, orderId: string): Promise<Order> {
		return toOrderDto(await loadOrder(getDb(), classroomId, orderId));
	},

	async create(
		classroomId: string,
		user: PosUser,
		input: { type: 'counter' } | { type: 'dine_in'; tableId: string; partySize: number }
	): Promise<Order> {
		const order = await transaction(async (tx) => {
			const classroom = (await classroomRepo.findById(tx, classroomId))!;
			const shift = await shiftRepo.findOpen(tx, classroomId);
			if (!shift) {
				throw conflict('drawer_closed', 'The drawer is closed. Your teacher needs to open a new shift.');
			}
			const table =
				input.type === 'dine_in'
					? await orderRepo.findTable(tx, classroomId, input.tableId)
					: undefined;
			if (input.type === 'dine_in') {
				if (!table) throw notFound('Table');
				if (table.status !== 'available') {
					throw conflict('table_taken', `Table ${table.number} is not available.`);
				}
				await orderRepo.setTableStatus(tx, table.id, 'seated');
			}
			const row = await orderRepo.insertOrder(tx, {
				classroomId,
				shiftId: shift.id,
				number: await orderRepo.nextOrderNumber(tx, shift.id),
				type: input.type,
				tableId: table?.id ?? null,
				tableNumber: table?.number ?? null,
				partySize: input.type === 'dine_in' ? input.partySize : 1,
				studentId: user.studentId,
				serverName: user.displayName,
				taxRateBps: classroom.taxRateBps
			});
			if (user.studentId) {
				const run = await scenarioRepo.findActiveRun(tx, classroomId, user.studentId);
				if (run && !run.orderId) await scenarioRepo.updateRun(tx, run.id, { orderId: row.id });
			}
			return toOrderDto(await loadOrder(tx, classroomId, row.id));
		});
		publish(classroomId, { type: 'floor' });
		return order;
	},

	addLine: (classroomId: string, orderId: string, input: AddLineRequest): Promise<Order> =>
		change(classroomId, orderId, async (tx, aggregate) => {
			assertEditable(aggregate);
			assertSeat(aggregate.row, input.seat);
			const item = await menuRepo.findItem(
				tx,
				await activeMenuId(tx, classroomId),
				input.menuItemId
			);
			if (!item) throw notFound('Menu item');
			if (item.is86) throw conflict('item_86', `${item.name} is 86'd.`);
			const modifiers = resolveModifiers(await menuRepo.listGroups(tx, [item.id]), input.optionIds);
			await orderRepo.insertLine(tx, {
				orderId,
				menuItemId: item.id,
				sku: item.sku,
				name: item.name,
				unitPriceCents: priceWith(item.priceCents, modifiers),
				qty: input.qty,
				seat: input.seat,
				modifiers,
				allergies: input.allergies,
				note: input.note,
				position: await orderRepo.nextLinePosition(tx, orderId)
			});
		}),

	/** Unsent lines can be edited freely. Fired lines can only change seats. */
	updateLine: (
		classroomId: string,
		orderId: string,
		lineId: string,
		changes: UpdateLineRequest
	): Promise<Order> =>
		change(classroomId, orderId, async (tx, aggregate) => {
			assertEditable(aggregate);
			const line = findLine(aggregate, lineId);
			const { seat, optionIds, ...rest } = changes;
			if (seat !== undefined) assertSeat(aggregate.row, seat);
			const touchesFood = optionIds !== undefined || Object.keys(rest).length > 0;
			if (line.status === 'voided' || (line.status === 'fired' && touchesFood)) {
				throw conflict('line_locked', `${line.name} was already sent to the kitchen.`);
			}
			let pricing = {};
			if (optionIds) {
				const item = line.menuItemId
					? await menuRepo.findItem(tx, await activeMenuId(tx, classroomId), line.menuItemId)
					: undefined;
				if (!item) throw conflict('item_removed', `${line.name} is no longer on the menu.`);
				const modifiers = resolveModifiers(await menuRepo.listGroups(tx, [item.id]), optionIds);
				pricing = { modifiers, unitPriceCents: priceWith(item.priceCents, modifiers) };
			}
			const values = { ...rest, ...pricing, ...(seat === undefined ? {} : { seat }) };
			if (Object.keys(values).length > 0) await orderRepo.updateLine(tx, lineId, values);
			return ticketUpdates(tx, classroomId, [line.ticketId]);
		}),

	removeLine: (classroomId: string, orderId: string, lineId: string): Promise<Order> =>
		change(classroomId, orderId, async (tx, aggregate) => {
			assertEditable(aggregate);
			const line = findLine(aggregate, lineId);
			if (line.status !== 'pending') {
				throw conflict('line_locked', `${line.name} was fired. A manager has to void it.`);
			}
			await orderRepo.deleteLine(tx, lineId);
		}),

	fire: (classroomId: string, orderId: string): Promise<Order> =>
		change(classroomId, orderId, async (tx, aggregate) => {
			assertOpen(aggregate);
			const ticketId = await firePending(tx, aggregate);
			if (!ticketId) throw conflict('nothing_to_fire', 'Everything has already been sent.');
			return [ticketEvent(await loadTicketDto(tx, classroomId, ticketId), 'fired')];
		}),

	async voidLine(
		classroomId: string,
		orderId: string,
		lineId: string,
		approval: Approval
	): Promise<Order> {
		await classroomService.verifyManagerPin(classroomId, approval);
		return change(classroomId, orderId, async (tx, aggregate) => {
			assertEditable(aggregate);
			const line = findLine(aggregate, lineId);
			if (line.status !== 'fired') {
				throw conflict('not_fired', 'Only fired items are voided. Remove unsent items instead.');
			}
			await orderRepo.updateLine(tx, lineId, {
				status: 'voided',
				comped: false,
				adjustReason: approval.reason
			});
			return ticketUpdates(tx, classroomId, [line.ticketId]);
		});
	},

	async compLine(
		classroomId: string,
		orderId: string,
		lineId: string,
		comped: boolean,
		approval: Approval
	): Promise<Order> {
		await classroomService.verifyManagerPin(classroomId, approval);
		return change(classroomId, orderId, async (tx, aggregate) => {
			assertEditable(aggregate);
			if (findLine(aggregate, lineId).status !== 'fired') {
				throw conflict('not_fired', 'Fire the item before comping it.');
			}
			await orderRepo.updateLine(tx, lineId, {
				comped,
				adjustReason: comped ? approval.reason : null
			});
		});
	},

	async applyDiscount(
		classroomId: string,
		orderId: string,
		discount: Discount | null,
		approval: Approval
	): Promise<Order> {
		await classroomService.verifyManagerPin(classroomId, approval);
		return change(classroomId, orderId, async (tx, aggregate) => {
			assertEditable(aggregate);
			await orderRepo.updateOrder(tx, orderId, {
				discountKind: discount?.kind ?? null,
				discountValue: discount?.value ?? null,
				discountReason: discount ? approval.reason : null
			});
		});
	},

	setSplit: (classroomId: string, orderId: string, split: Split): Promise<Order> =>
		change(classroomId, orderId, async (tx, aggregate) => {
			assertEditable(aggregate);
			if (split.mode === 'seat' && aggregate.row.type === 'counter') {
				throw conflict('no_seats', 'Counter orders have no seats. Split evenly instead.');
			}
			await orderRepo.updateOrder(tx, orderId, {
				splitMode: split.mode,
				splitWays: split.mode === 'even' ? split.ways : null
			});
		}),

	transfer: (classroomId: string, orderId: string, tableId: string): Promise<Order> =>
		change(classroomId, orderId, async (tx, aggregate) => {
			assertOpen(aggregate);
			const { row, lines } = aggregate;
			if (!row.tableId) throw conflict('not_dine_in', 'Counter orders have no table to transfer.');
			const from = (await orderRepo.findTable(tx, classroomId, row.tableId))!;
			const to = await orderRepo.findTable(tx, classroomId, tableId);
			if (!to) throw notFound('Table');
			if (to.status !== 'available') {
				throw conflict('table_taken', `Table ${to.number} is not available.`);
			}
			await orderRepo.updateOrder(tx, orderId, { tableId: to.id, tableNumber: to.number });
			await orderRepo.setTableStatus(tx, to.id, from.status);
			const served = lines.some((line) => line.status !== 'pending');
			await orderRepo.setTableStatus(tx, from.id, served ? 'dirty' : 'available');
			return ticketUpdates(
				tx,
				classroomId,
				lines.map((line) => line.ticketId)
			);
		}),

	dropCheck: (classroomId: string, orderId: string): Promise<Order> =>
		change(classroomId, orderId, async (tx, aggregate) => {
			assertOpen(aggregate);
			const { row, lines } = aggregate;
			if (!row.tableId) throw conflict('not_dine_in', 'Only table checks are dropped.');
			if (activeLines(lines).length === 0) throw conflict('empty_check', 'There is nothing on this check.');
			if (lines.some((line) => line.status === 'pending')) {
				throw conflict('unsent_items', 'Fire or remove the unsent items first.');
			}
			await orderRepo.setTableStatus(tx, row.tableId, 'check_dropped');
		}),

	/** Closes a check with nothing to collect. An order nobody added to is discarded instead. */
	async closeWithoutPayment(classroomId: string, orderId: string): Promise<void> {
		await transaction(async (tx) => {
			const aggregate = await loadOrder(tx, classroomId, orderId);
			assertOpen(aggregate);
			const { row, lines } = aggregate;
			if (lines.length === 0) {
				await orderRepo.deleteOrder(tx, orderId);
				if (row.tableId) await orderRepo.setTableStatus(tx, row.tableId, 'available');
				return;
			}
			if (lines.some((line) => line.status === 'pending')) {
				throw conflict('unsent_items', 'Fire or remove the unsent items first.');
			}
			if (priceOrder(aggregate).totals.totalCents > 0) {
				throw conflict('balance_due', 'This check still has a balance.');
			}
			await closeOrder(tx, row);
		});
		publish(classroomId, { type: 'floor' });
	},

	async cleanTable(classroomId: string, tableId: string): Promise<void> {
		await transaction(async (tx) => {
			const table = await orderRepo.findTable(tx, classroomId, tableId);
			if (!table) throw notFound('Table');
			if (table.status !== 'dirty') throw conflict('not_dirty', `Table ${table.number} is not dirty.`);
			await orderRepo.setTableStatus(tx, tableId, 'available');
		});
		publish(classroomId, { type: 'floor' });
	}
};
