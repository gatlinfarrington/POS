import { and, asc, desc, eq, inArray, max } from 'drizzle-orm';
import type { Db } from '../db/index.js';
import { diningTables, orderLines, orders, payments, tickets } from '../db/schema.js';
import type { TableStatus } from '../../domain/order.js';

export type TableRow = typeof diningTables.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type LineRow = typeof orderLines.$inferSelect;
export type PaymentRow = typeof payments.$inferSelect;
export type TicketRow = typeof tickets.$inferSelect;

export const orderRepo = {
	// ------------------------------------------------------------ tables
	async listTables(db: Db, classroomId: string): Promise<TableRow[]> {
		return await db
			.select()
			.from(diningTables)
			.where(eq(diningTables.classroomId, classroomId))
			.orderBy(asc(diningTables.number));
	},
	async findTable(db: Db, classroomId: string, id: string): Promise<TableRow | undefined> {
		return (
			await db
				.select()
				.from(diningTables)
				.where(and(eq(diningTables.classroomId, classroomId), eq(diningTables.id, id)))
		)[0];
	},
	async insertTables(db: Db, values: (typeof diningTables.$inferInsert)[]) {
		await db.insert(diningTables).values(values);
	},
	async setTableStatus(db: Db, id: string, status: TableStatus) {
		await db.update(diningTables).set({ status }).where(eq(diningTables.id, id));
	},
	async resetTables(db: Db, classroomId: string) {
		await db
			.update(diningTables)
			.set({ status: 'available' })
			.where(eq(diningTables.classroomId, classroomId));
	},

	// ------------------------------------------------------------ orders
	async findOrder(db: Db, classroomId: string, id: string): Promise<OrderRow | undefined> {
		return (
			await db
				.select()
				.from(orders)
				.where(and(eq(orders.classroomId, classroomId), eq(orders.id, id)))
		)[0];
	},
	async listOrders(
		db: Db,
		classroomId: string,
		filter: { status: OrderRow['status']; type?: OrderRow['type']; shiftId?: string }
	): Promise<OrderRow[]> {
		return await db
			.select()
			.from(orders)
			.where(
				and(
					eq(orders.classroomId, classroomId),
					eq(orders.status, filter.status),
					filter.type ? eq(orders.type, filter.type) : undefined,
					filter.shiftId ? eq(orders.shiftId, filter.shiftId) : undefined
				)
			)
			.orderBy(filter.status === 'open' ? asc(orders.number) : desc(orders.closedAt));
	},
	async nextOrderNumber(db: Db, shiftId: string): Promise<number> {
		const rows = await db
			.select({ last: max(orders.number) })
			.from(orders)
			.where(eq(orders.shiftId, shiftId));
		return (rows[0]?.last ?? 100) + 1;
	},
	async insertOrder(db: Db, values: typeof orders.$inferInsert): Promise<OrderRow> {
		return (await db.insert(orders).values(values).returning())[0]!;
	},
	async updateOrder(db: Db, id: string, values: Partial<typeof orders.$inferInsert>) {
		await db.update(orders).set(values).where(eq(orders.id, id));
	},
	async deleteOrder(db: Db, id: string) {
		await db.delete(orders).where(eq(orders.id, id));
	},
	async deleteOpenOrders(db: Db, classroomId: string) {
		await db
			.delete(orders)
			.where(and(eq(orders.classroomId, classroomId), eq(orders.status, 'open')));
	},

	// ------------------------------------------------------------ lines
	async listLines(db: Db, orderIds: string[]): Promise<LineRow[]> {
		if (orderIds.length === 0) return [];
		return await db
			.select()
			.from(orderLines)
			.where(inArray(orderLines.orderId, orderIds))
			.orderBy(asc(orderLines.position));
	},
	async nextLinePosition(db: Db, orderId: string): Promise<number> {
		const rows = await db
			.select({ last: max(orderLines.position) })
			.from(orderLines)
			.where(eq(orderLines.orderId, orderId));
		return (rows[0]?.last ?? -1) + 1;
	},
	async insertLine(db: Db, values: typeof orderLines.$inferInsert): Promise<LineRow> {
		return (await db.insert(orderLines).values(values).returning())[0]!;
	},
	async updateLine(db: Db, id: string, values: Partial<typeof orderLines.$inferInsert>) {
		await db.update(orderLines).set(values).where(eq(orderLines.id, id));
	},
	async deleteLine(db: Db, id: string) {
		await db.delete(orderLines).where(eq(orderLines.id, id));
	},
	async firePendingLines(db: Db, orderId: string, ticketId: string) {
		await db
			.update(orderLines)
			.set({ status: 'fired', ticketId })
			.where(and(eq(orderLines.orderId, orderId), eq(orderLines.status, 'pending')));
	},

	// ------------------------------------------------------------ payments
	async listPayments(db: Db, orderIds: string[]): Promise<PaymentRow[]> {
		if (orderIds.length === 0) return [];
		return await db
			.select()
			.from(payments)
			.where(inArray(payments.orderId, orderIds))
			.orderBy(asc(payments.createdAt));
	},
	async insertPayment(db: Db, values: typeof payments.$inferInsert): Promise<PaymentRow> {
		return (await db.insert(payments).values(values).returning())[0]!;
	},

	// ------------------------------------------------------------ kitchen tickets
	async findTicket(db: Db, classroomId: string, id: string): Promise<TicketRow | undefined> {
		return (
			await db
				.select()
				.from(tickets)
				.where(and(eq(tickets.classroomId, classroomId), eq(tickets.id, id)))
		)[0];
	},
	async listTickets(
		db: Db,
		classroomId: string,
		status: TicketRow['status'],
		limit = 200
	): Promise<TicketRow[]> {
		return await db
			.select()
			.from(tickets)
			.where(and(eq(tickets.classroomId, classroomId), eq(tickets.status, status)))
			.orderBy(status === 'active' ? asc(tickets.firedAt) : desc(tickets.readyAt))
			.limit(limit);
	},
	async listOrderTickets(db: Db, orderId: string): Promise<TicketRow[]> {
		return await db
			.select()
			.from(tickets)
			.where(eq(tickets.orderId, orderId))
			.orderBy(asc(tickets.round));
	},
	async insertTicket(db: Db, values: typeof tickets.$inferInsert): Promise<TicketRow> {
		return (await db.insert(tickets).values(values).returning())[0]!;
	},
	async updateTicket(db: Db, id: string, values: Partial<typeof tickets.$inferInsert>) {
		return (await db.update(tickets).set(values).where(eq(tickets.id, id)).returning())[0]!;
	},
	async deleteTickets(db: Db, classroomId: string) {
		await db.delete(tickets).where(eq(tickets.classroomId, classroomId));
	}
};
