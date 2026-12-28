import type { KdsSnapshot, KitchenTicket } from '../../contracts/index.js';
import { getDb, transaction, type Db } from '../db/index.js';
import { publish } from '../realtime/bus.js';
import { orderRepo, type TicketRow } from '../repositories/orderRepo.js';
import { conflict, notFound } from './errors.js';
import { loadTicketDto, toTicketDto } from './orderAggregate.js';

const COMPLETED_LIMIT = 30;

async function toDtos(db: Db, classroomId: string, tickets: TicketRow[]): Promise<KitchenTicket[]> {
	const orderIds = [...new Set(tickets.map((ticket) => ticket.orderId))];
	const lines = await orderRepo.listLines(db, orderIds);
	const result: KitchenTicket[] = [];
	for (const ticket of tickets) {
		const order = await orderRepo.findOrder(db, classroomId, ticket.orderId);
		if (order) result.push(toTicketDto(ticket, order, lines));
	}
	return result;
}

/** Table status follows the kitchen: food is ready only when no ticket for the order is still cooking. */
async function syncTable(db: Db, classroomId: string, orderId: string): Promise<void> {
	const order = await orderRepo.findOrder(db, classroomId, orderId);
	if (!order?.tableId || order.status !== 'open') return;
	const table = await orderRepo.findTable(db, classroomId, order.tableId);
	if (table?.status !== 'fired' && table?.status !== 'ready') return;
	const cooking = (await orderRepo.listOrderTickets(db, orderId)).some((t) => t.status === 'active');
	await orderRepo.setTableStatus(db, table.id, cooking ? 'fired' : 'ready');
}

export const kdsService = {
	async snapshot(classroomId: string): Promise<KdsSnapshot> {
		const db = getDb();
		return {
			serverTime: new Date().toISOString(),
			active: await toDtos(db, classroomId, await orderRepo.listTickets(db, classroomId, 'active')),
			completed: await toDtos(
				db,
				classroomId,
				await orderRepo.listTickets(db, classroomId, 'ready', COMPLETED_LIMIT)
			)
		};
	},

	async bump(classroomId: string, ticketId: string): Promise<KitchenTicket> {
		const ticket = await transaction(async (tx) => {
			const row = await orderRepo.findTicket(tx, classroomId, ticketId);
			if (!row) throw notFound('Ticket');
			if (row.status === 'active') {
				await orderRepo.updateTicket(tx, ticketId, { status: 'ready', readyAt: new Date() });
				await syncTable(tx, classroomId, row.orderId);
			}
			return loadTicketDto(tx, classroomId, ticketId);
		});
		publish(classroomId, { type: 'ticket', ticket, change: 'ready' }, { type: 'floor' });
		return ticket;
	},

	/** Brings back a specific ticket, or the most recently bumped one. The timer keeps its fire time. */
	async recall(classroomId: string, ticketId?: string): Promise<KitchenTicket> {
		const ticket = await transaction(async (tx) => {
			const row = ticketId
				? await orderRepo.findTicket(tx, classroomId, ticketId)
				: (await orderRepo.listTickets(tx, classroomId, 'ready', 1))[0];
			if (!row) throw conflict('nothing_to_recall', 'There is no completed ticket to recall.');
			await orderRepo.updateTicket(tx, row.id, { status: 'active', readyAt: null });
			await syncTable(tx, classroomId, row.orderId);
			return loadTicketDto(tx, classroomId, row.id);
		});
		publish(classroomId, { type: 'ticket', ticket, change: 'recalled' }, { type: 'floor' });
		return ticket;
	}
};
