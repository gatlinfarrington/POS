import type { KitchenTicket, Order } from '../../contracts/index.js';
import type { Discount } from '../../domain/money.js';
import { buildChecks, calculateTotals, effectiveCashMode, type CashMode, type Split } from '../../domain/order.js';
import type { Db } from '../db/index.js';
import { classroomRepo } from '../repositories/classroomRepo.js';
import {
	orderRepo,
	type LineRow,
	type OrderRow,
	type PaymentRow,
	type TicketRow
} from '../repositories/orderRepo.js';
import { scenarioRepo, type RunRow } from '../repositories/scenarioRepo.js';
import { conflict, notFound } from './errors.js';

/** An order with everything needed to price, pay and display it. */
export interface OrderAggregate {
	row: OrderRow;
	lines: LineRow[];
	payments: PaymentRow[];
	run: RunRow | undefined;
	cashMode: CashMode;
}

export function discountOf(row: OrderRow): Discount | null {
	if (!row.discountKind || row.discountValue === null) return null;
	return { kind: row.discountKind, value: row.discountValue };
}

export function splitOf(row: OrderRow): Split {
	if (row.splitMode === 'even') return { mode: 'even', ways: row.splitWays ?? 2 };
	return { mode: row.splitMode };
}

export async function loadOrder(
	db: Db,
	classroomId: string,
	orderId: string
): Promise<OrderAggregate> {
	const row = await orderRepo.findOrder(db, classroomId, orderId);
	if (!row) throw notFound('Order');
	const classroom = (await classroomRepo.findById(db, classroomId))!;
	const run = (await scenarioRepo.activeRunsByOrder(db, [orderId])).get(orderId);
	return {
		row,
		lines: await orderRepo.listLines(db, [orderId]),
		payments: await orderRepo.listPayments(db, [orderId]),
		run,
		cashMode: effectiveCashMode(classroom.cashMode, run !== undefined)
	};
}

export function priceOrder({ row, lines, payments }: Pick<OrderAggregate, 'row' | 'lines' | 'payments'>) {
	const totals = calculateTotals(lines, discountOf(row), row.taxRateBps);
	return { totals, checks: buildChecks(lines, totals, splitOf(row), payments) };
}

export function assertOpen({ row }: OrderAggregate): void {
	if (row.status !== 'open') throw conflict('order_closed', 'This check is already closed.');
}

/** Once money has changed hands the check is frozen, or the split amounts would stop adding up. */
export function assertEditable(aggregate: OrderAggregate): void {
	assertOpen(aggregate);
	if (aggregate.payments.length > 0) {
		throw conflict('order_has_payments', 'This check has a payment on it. Finish checkout first.');
	}
}

export function toOrderDto(aggregate: OrderAggregate): Order {
	const { row, lines, payments, run, cashMode } = aggregate;
	return {
		...row,
		discount: discountOf(row),
		split: splitOf(row),
		lines,
		...priceOrder(aggregate),
		payments: payments.map((payment) => ({
			...payment,
			createdAt: payment.createdAt.toISOString()
		})),
		cashMode,
		scenarioRunId: run?.id ?? null,
		createdAt: row.createdAt.toISOString(),
		closedAt: row.closedAt?.toISOString() ?? null
	};
}

export function toTicketDto(ticket: TicketRow, order: OrderRow, lines: LineRow[]): KitchenTicket {
	return {
		id: ticket.id,
		orderId: order.id,
		orderNumber: order.number,
		round: ticket.round,
		type: order.type,
		tableNumber: order.tableNumber,
		serverName: order.serverName,
		status: ticket.status,
		firedAt: ticket.firedAt.toISOString(),
		readyAt: ticket.readyAt?.toISOString() ?? null,
		lines: lines
			.filter((line) => line.ticketId === ticket.id)
			.map((line) => ({
				id: line.id,
				name: line.name,
				qty: line.qty,
				seat: line.seat,
				modifiers: line.modifiers.map((modifier) => modifier.name),
				allergies: line.allergies,
				note: line.note,
				voided: line.status === 'voided'
			}))
	};
}

export async function loadTicketDto(
	db: Db,
	classroomId: string,
	ticketId: string
): Promise<KitchenTicket> {
	const ticket = await orderRepo.findTicket(db, classroomId, ticketId);
	if (!ticket) throw notFound('Ticket');
	const order = (await orderRepo.findOrder(db, classroomId, ticket.orderId))!;
	return toTicketDto(ticket, order, await orderRepo.listLines(db, [order.id]));
}

/** Sends every unsent line to the kitchen as one ticket. Returns null when there is nothing to send. */
export async function firePending(db: Db, aggregate: OrderAggregate): Promise<string | null> {
	const { row, lines } = aggregate;
	if (!lines.some((line) => line.status === 'pending')) return null;
	const rounds = await orderRepo.listOrderTickets(db, row.id);
	const ticket = await orderRepo.insertTicket(db, {
		classroomId: row.classroomId,
		orderId: row.id,
		round: rounds.length + 1
	});
	await orderRepo.firePendingLines(db, row.id, ticket.id);
	if (row.tableId) await orderRepo.setTableStatus(db, row.tableId, 'fired');
	return ticket.id;
}

export async function closeOrder(db: Db, row: OrderRow): Promise<void> {
	await orderRepo.updateOrder(db, row.id, { status: 'closed', closedAt: new Date() });
	if (row.tableId) await orderRepo.setTableStatus(db, row.tableId, 'dirty');
}
