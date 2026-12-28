import type { PaymentRequest, PaymentResult, RealtimeEvent } from '../../contracts/index.js';
import { checkChange, tenderCash } from '../../domain/money.js';
import { transaction } from '../db/index.js';
import { publish } from '../realtime/bus.js';
import { orderRepo } from '../repositories/orderRepo.js';
import { AppError, conflict } from './errors.js';
import {
	assertOpen,
	closeOrder,
	firePending,
	loadOrder,
	loadTicketDto,
	priceOrder,
	toOrderDto
} from './orderAggregate.js';

export const paymentService = {
	/** Records one simulated payment. The order closes itself when every guest check is paid. */
	async pay(classroomId: string, orderId: string, request: PaymentRequest): Promise<PaymentResult> {
		const { result, events } = await transaction(async (tx) => {
			const aggregate = await loadOrder(tx, classroomId, orderId);
			assertOpen(aggregate);
			const { row, lines, cashMode } = aggregate;
			if (row.type === 'dine_in' && lines.some((line) => line.status === 'pending')) {
				throw conflict('unsent_items', 'Fire or remove the unsent items before taking payment.');
			}
			const check = priceOrder(aggregate).checks.find((c) => c.key === request.checkKey);
			if (!check) throw new AppError(400, 'unknown_check', 'The split changed. Pick the check again.');
			if (check.dueCents <= 0) throw conflict('already_paid', `${check.label} has nothing due.`);

			let changeCorrect: boolean | null = null;
			let amounts;
			if (request.method === 'cash') {
				const { applied, changeDue } = tenderCash(check.dueCents, request.tenderedCents);
				let changeGiven = changeDue;
				if (cashMode === 'test') {
					if (request.changeGivenCents === undefined && changeDue > 0) {
						throw new AppError(400, 'change_required', 'Enter the change you are handing back.');
					}
					changeGiven = request.changeGivenCents ?? 0;
					if (changeGiven > request.tenderedCents) {
						throw new AppError(400, 'change_too_high', 'You cannot give back more than you were handed.');
					}
					if (changeDue > 0 || changeGiven > 0) {
						changeCorrect = checkChange(changeDue, changeGiven).correct;
					}
				}
				amounts = {
					amountCents: applied,
					tenderedCents: request.tenderedCents,
					changeDueCents: changeDue,
					changeGivenCents: changeGiven
				};
			} else {
				amounts = {
					entry: request.entry,
					amountCents: check.dueCents,
					tipCents: request.tipCents,
					tenderedCents: check.dueCents + request.tipCents
				};
			}
			const inserted = await orderRepo.insertPayment(tx, {
				orderId,
				checkKey: check.key,
				method: request.method,
				cashMode,
				...amounts
			});

			const events: RealtimeEvent[] = [];
			const paid = await loadOrder(tx, classroomId, orderId);
			if (priceOrder(paid).checks.every((c) => c.dueCents <= 0)) {
				// Cafés take payment before the drink is made, so paying sends the order.
				const ticketId = await firePending(tx, paid);
				await closeOrder(tx, row);
				if (ticketId) {
					events.push({
						type: 'ticket',
						change: 'fired',
						ticket: await loadTicketDto(tx, classroomId, ticketId)
					});
				}
			}
			const order = toOrderDto(await loadOrder(tx, classroomId, orderId));
			const payment = order.payments.find((candidate) => candidate.id === inserted.id)!;
			return { result: { order, payment, changeCorrect }, events };
		});
		publish(classroomId, ...events, { type: 'floor' });
		return result;
	}
};
