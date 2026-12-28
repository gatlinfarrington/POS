import { sumCents, type Cents } from './money.js';
import { calculateTotals, lineTotal, type PricedLine } from './order.js';
import type { BasisPoints, Discount } from './money.js';

export interface ClosedOrder {
	lines: readonly (PricedLine & { name: string })[];
	discount: Discount | null;
	taxRateBps: BasisPoints;
}

export interface ShiftPayment {
	method: 'cash' | 'card';
	/** Portion of the check this payment covered, excluding tip and change. */
	amountCents: Cents;
	tipCents: Cents;
	tenderedCents: Cents;
	changeDueCents: Cents;
	changeGivenCents: Cents;
}

export interface ShiftReport {
	orderCount: number;
	grossSalesCents: Cents;
	compCents: Cents;
	compCount: number;
	discountCents: Cents;
	voidCents: Cents;
	voidCount: number;
	netSalesCents: Cents;
	taxCents: Cents;
	totalCollectedCents: Cents;
	cashSalesCents: Cents;
	cardSalesCents: Cents;
	cardTipCents: Cents;
	cashPaymentCount: number;
	cardPaymentCount: number;
	openingFloatCents: Cents;
	/** Opening float plus cash sales: what the drawer holds if every guest got correct change. */
	expectedCashCents: Cents;
	countedCashCents: Cents | null;
	/** Counted minus expected. Positive is over, negative is short. Null until counted. */
	varianceCents: Cents | null;
	changeAttempts: number;
	changeErrors: number;
	/** The part of the variance explained by wrong change. Negative when too much was handed out. */
	changeErrorImpactCents: Cents;
	topItems: { name: string; qty: number; salesCents: Cents }[];
}

export function varianceLabel(varianceCents: Cents): 'Over' | 'Short' | 'Balanced' {
	if (varianceCents > 0) return 'Over';
	return varianceCents < 0 ? 'Short' : 'Balanced';
}

export function buildShiftReport(input: {
	openingFloatCents: Cents;
	countedCashCents: Cents | null;
	orders: readonly ClosedOrder[];
	payments: readonly ShiftPayment[];
	topItemLimit?: number;
}): ShiftReport {
	const { orders, payments, openingFloatCents, countedCashCents } = input;
	const totals = orders.map((o) => calculateTotals(o.lines, o.discount, o.taxRateBps));
	const lines = orders.flatMap((order) => order.lines);
	const cash = payments.filter((payment) => payment.method === 'cash');
	const card = payments.filter((payment) => payment.method === 'card');

	const cashSalesCents = sumCents(cash.map((p) => p.amountCents));
	const cardSalesCents = sumCents(card.map((p) => p.amountCents));
	const expectedCashCents =
		openingFloatCents + sumCents(cash.map((p) => p.tenderedCents - p.changeDueCents));

	const withChange = cash.filter((p) => p.changeDueCents > 0 || p.changeGivenCents > 0);
	const items = new Map<string, { name: string; qty: number; salesCents: Cents }>();
	for (const line of lines) {
		if (line.status === 'voided') continue;
		const entry = items.get(line.name) ?? { name: line.name, qty: 0, salesCents: 0 };
		entry.qty += line.qty;
		entry.salesCents += line.comped ? 0 : lineTotal(line);
		items.set(line.name, entry);
	}

	return {
		orderCount: orders.length,
		grossSalesCents: sumCents(totals.map((t) => t.grossCents)),
		compCents: sumCents(totals.map((t) => t.compCents)),
		compCount: lines.filter((line) => line.comped && line.status !== 'voided').length,
		discountCents: sumCents(totals.map((t) => t.discountCents)),
		voidCents: sumCents(totals.map((t) => t.voidCents)),
		voidCount: lines.filter((line) => line.status === 'voided').length,
		netSalesCents: sumCents(totals.map((t) => t.netCents)),
		taxCents: sumCents(totals.map((t) => t.taxCents)),
		totalCollectedCents: cashSalesCents + cardSalesCents,
		cashSalesCents,
		cardSalesCents,
		cardTipCents: sumCents(card.map((p) => p.tipCents)),
		cashPaymentCount: cash.length,
		cardPaymentCount: card.length,
		openingFloatCents,
		expectedCashCents,
		countedCashCents,
		varianceCents: countedCashCents === null ? null : countedCashCents - expectedCashCents,
		changeAttempts: withChange.length,
		changeErrors: withChange.filter((p) => p.changeGivenCents !== p.changeDueCents).length,
		changeErrorImpactCents: sumCents(cash.map((p) => p.changeDueCents - p.changeGivenCents)),
		topItems: [...items.values()]
			.sort((a, b) => b.qty - a.qty || b.salesCents - a.salesCents || a.name.localeCompare(b.name))
			.slice(0, input.topItemLimit ?? 5)
	};
}
