import {
	calculateDiscount,
	calculateTax,
	splitBySeat,
	splitEvenly,
	sumCents,
	type BasisPoints,
	type Cents,
	type Discount,
	type SeatShare
} from './money.js';

export const ALLERGENS = ['gluten', 'nuts', 'dairy', 'shellfish'] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const TABLE_STATUSES = [
	'available',
	'seated',
	'fired',
	'ready',
	'check_dropped',
	'dirty'
] as const;
export type TableStatus = (typeof TABLE_STATUSES)[number];

export type OrderType = 'dine_in' | 'counter';
export type CashMode = 'practice' | 'test';
export type LineStatus = 'pending' | 'fired' | 'voided';
export type Split = { mode: 'none' } | { mode: 'even'; ways: number } | { mode: 'seat' };

export interface PricedLine {
	unitPriceCents: Cents;
	qty: number;
	seat: number;
	status: LineStatus;
	comped: boolean;
}

export interface OrderTotals {
	/** Menu price of everything not voided, before comps and discounts. */
	grossCents: Cents;
	compCents: Cents;
	discountCents: Cents;
	netCents: Cents;
	taxCents: Cents;
	totalCents: Cents;
	/** Menu price of voided lines, reported but never charged. */
	voidCents: Cents;
}

export const lineTotal = (line: Pick<PricedLine, 'unitPriceCents' | 'qty'>): Cents =>
	line.unitPriceCents * line.qty;

export function calculateTotals(
	lines: readonly PricedLine[],
	discount: Discount | null,
	taxRate: BasisPoints
): OrderTotals {
	const active = lines.filter((line) => line.status !== 'voided');
	const grossCents = sumCents(active.map(lineTotal));
	const compCents = sumCents(active.filter((line) => line.comped).map(lineTotal));
	const discountCents = calculateDiscount(grossCents - compCents, discount);
	const netCents = grossCents - compCents - discountCents;
	const taxCents = calculateTax(netCents, taxRate);
	return {
		grossCents,
		compCents,
		discountCents,
		netCents,
		taxCents,
		totalCents: netCents + taxCents,
		voidCents: sumCents(lines.filter((line) => line.status === 'voided').map(lineTotal))
	};
}

export interface GuestCheck {
	key: string;
	label: string;
	totalCents: Cents;
	/** Pre-tax amount, which is what tip percentages are based on. */
	netCents: Cents;
	paidCents: Cents;
	dueCents: Cents;
}

export function seatShares(
	lines: readonly PricedLine[],
	totals: Pick<OrderTotals, 'discountCents' | 'taxCents'>
): SeatShare[] {
	const charges = lines
		.filter((line) => line.status !== 'voided')
		.map((line) => ({ seat: line.seat, cents: line.comped ? 0 : lineTotal(line) }));
	return splitBySeat(charges, totals.discountCents, totals.taxCents);
}

/** Divides an order into the guest checks that have to be paid. The checks always sum to the order. */
export function buildChecks(
	lines: readonly PricedLine[],
	totals: OrderTotals,
	split: Split,
	payments: readonly { checkKey: string; amountCents: Cents }[]
): GuestCheck[] {
	const parts: Pick<GuestCheck, 'key' | 'label' | 'totalCents' | 'netCents'>[] = [];

	if (split.mode === 'even') {
		const nets = splitEvenly(totals.netCents, split.ways);
		splitEvenly(totals.totalCents, split.ways).forEach((totalCents, index) =>
			parts.push({
				key: `even-${index + 1}`,
				label: `Check ${index + 1} of ${split.ways}`,
				totalCents,
				netCents: nets[index]!
			})
		);
	} else if (split.mode === 'seat') {
		for (const share of seatShares(lines, totals)) {
			parts.push({
				key: `seat-${share.seat}`,
				label: `Seat ${share.seat}`,
				totalCents: share.total,
				netCents: share.subtotal - share.discount
			});
		}
	} else {
		parts.push({
			key: 'all',
			label: 'Full check',
			totalCents: totals.totalCents,
			netCents: totals.netCents
		});
	}

	return parts.map((part) => {
		const paidCents = sumCents(
			payments.filter((payment) => payment.checkKey === part.key).map((p) => p.amountCents)
		);
		return { ...part, paidCents, dueCents: part.totalCents - paidCents };
	});
}

/** A graded scenario always runs in test mode, otherwise the screen would give away the answer. */
export function effectiveCashMode(classroomMode: CashMode, isScenario: boolean): CashMode {
	return isScenario ? 'test' : classroomMode;
}

export const KDS_WARNING_SECONDS = 8 * 60;
export const KDS_OVERDUE_SECONDS = 12 * 60;

export function ticketUrgency(elapsedSeconds: number): 'normal' | 'warning' | 'overdue' {
	if (elapsedSeconds >= KDS_OVERDUE_SECONDS) return 'overdue';
	if (elapsedSeconds >= KDS_WARNING_SECONDS) return 'warning';
	return 'normal';
}

export function formatElapsed(totalSeconds: number): string {
	const seconds = Math.max(0, Math.floor(totalSeconds));
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const pad = (value: number) => String(value).padStart(2, '0');
	return hours > 0
		? `${hours}:${pad(minutes)}:${pad(seconds % 60)}`
		: `${minutes}:${pad(seconds % 60)}`;
}
