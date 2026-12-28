import type { Shift, ShiftOverview } from '../../contracts/index.js';
import { countDrawer, type DrawerCount } from '../../domain/money.js';
import { buildShiftReport, type ShiftReport } from '../../domain/reconciliation.js';
import { getDb, transaction, type Db } from '../db/index.js';
import { publish } from '../realtime/bus.js';
import { classroomRepo } from '../repositories/classroomRepo.js';
import { orderRepo, type OrderRow } from '../repositories/orderRepo.js';
import { scenarioRepo } from '../repositories/scenarioRepo.js';
import { shiftRepo, type ShiftRow } from '../repositories/shiftRepo.js';
import { conflict } from './errors.js';
import { discountOf } from './orderAggregate.js';

const toDto = (row: ShiftRow): Shift => ({
	...row,
	openedAt: row.openedAt.toISOString(),
	closedAt: row.closedAt?.toISOString() ?? null
});

const orderLabel = (order: OrderRow) =>
	order.tableNumber ? `Table ${order.tableNumber}` : `Order #${order.number}`;

async function buildReport(
	db: Db,
	shift: ShiftRow,
	countedCashCents: number | null
): Promise<ShiftReport> {
	const closed = await orderRepo.listOrders(db, shift.classroomId, {
		status: 'closed',
		shiftId: shift.id
	});
	const ids = closed.map((order) => order.id);
	const lines = await orderRepo.listLines(db, ids);
	return buildShiftReport({
		openingFloatCents: shift.openingFloatCents,
		countedCashCents,
		orders: closed.map((order) => ({
			lines: lines.filter((line) => line.orderId === order.id),
			discount: discountOf(order),
			taxRateBps: order.taxRateBps
		})),
		payments: await orderRepo.listPayments(db, ids)
	});
}

export const shiftService = {
	async overview(classroomId: string): Promise<ShiftOverview> {
		const db = getDb();
		const open = await shiftRepo.findOpen(db, classroomId);
		const history = (await shiftRepo.listFinished(db, classroomId)).map(toDto);
		if (!open) return { open: null, history };
		const openOrders = await orderRepo.listOrders(db, classroomId, { status: 'open' });
		const closedOrders = await orderRepo.listOrders(db, classroomId, {
			status: 'closed',
			shiftId: open.id
		});
		return {
			open: {
				...open,
				openedAt: open.openedAt.toISOString(),
				closedOrderCount: closedOrders.length,
				openOrders: openOrders.map((order) => ({
					id: order.id,
					label: orderLabel(order),
					serverName: order.serverName
				}))
			},
			history
		};
	},

	async open(classroomId: string, openingFloatCents: number): Promise<void> {
		await transaction(async (tx) => {
			if (await shiftRepo.findOpen(tx, classroomId)) {
				throw conflict('shift_open', 'A shift is already open.');
			}
			await shiftRepo.open(tx, classroomId, openingFloatCents);
		});
		publish(classroomId, { type: 'floor' });
	},

	/** Closes the drawer and freezes the Z-report. Every check has to be settled first. */
	async close(classroomId: string, countedBy: string, drawer: DrawerCount): Promise<Shift> {
		const shift = await transaction(async (tx) => {
			const open = await shiftRepo.findOpen(tx, classroomId);
			if (!open) throw conflict('no_open_shift', 'There is no open shift to close.');
			const unpaid = await orderRepo.listOrders(tx, classroomId, { status: 'open' });
			if (unpaid.length > 0) {
				throw conflict(
					'open_checks',
					`Settle ${unpaid.map(orderLabel).join(', ')} before closing the drawer.`
				);
			}
			const report = await buildReport(tx, open, countDrawer(drawer));
			return shiftRepo.update(tx, open.id, {
				status: 'closed',
				countedBy,
				drawerCount: drawer,
				report,
				closedAt: new Date()
			});
		});
		publish(classroomId, { type: 'floor' });
		return toDto(shift);
	},

	/**
	 * Clears the floor, the kitchen and the drawer for the next class. The menu, roster and gradebook
	 * stay. If the drawer had sales but was never counted, its report is kept as uncounted.
	 */
	async resetPeriod(classroomId: string): Promise<void> {
		await transaction(async (tx) => {
			await scenarioRepo.abandonActiveRuns(tx, classroomId);
			await orderRepo.deleteOpenOrders(tx, classroomId);
			await orderRepo.deleteTickets(tx, classroomId);
			await orderRepo.resetTables(tx, classroomId);

			const open = await shiftRepo.findOpen(tx, classroomId);
			if (open) {
				const report = await buildReport(tx, open, null);
				if (report.orderCount > 0) {
					await shiftRepo.update(tx, open.id, { status: 'reset', report, closedAt: new Date() });
				} else {
					await shiftRepo.remove(tx, open.id);
				}
			}
			const classroom = (await classroomRepo.findById(tx, classroomId))!;
			await shiftRepo.open(tx, classroomId, classroom.defaultFloatCents);
		});
		publish(classroomId, { type: 'reset' }, { type: 'floor' });
	}
};
