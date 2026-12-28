import { describe, expect, it } from 'vitest';
import { buildShiftReport, varianceLabel, type ClosedOrder, type ShiftPayment } from './reconciliation.js';

const orders: ClosedOrder[] = [
	{
		discount: { kind: 'percent', value: 1000 },
		taxRateBps: 860,
		lines: [
			{ name: 'Burger', unitPriceCents: 1400, qty: 2, seat: 1, status: 'fired', comped: false },
			{ name: 'Soup', unitPriceCents: 700, qty: 1, seat: 1, status: 'fired', comped: true },
			{ name: 'Tea', unitPriceCents: 300, qty: 1, seat: 1, status: 'voided', comped: false }
		]
	},
	{
		discount: null,
		taxRateBps: 860,
		lines: [{ name: 'Tea', unitPriceCents: 300, qty: 3, seat: 0, status: 'fired', comped: false }]
	}
];
// Order 1: net 2520, tax 217, total 2737. Order 2: net 900, tax 77, total 977.
const cash = (overrides: Partial<ShiftPayment> = {}): ShiftPayment => ({
	method: 'cash',
	amountCents: 2737,
	tipCents: 0,
	tenderedCents: 4000,
	changeDueCents: 1263,
	changeGivenCents: 1263,
	...overrides
});
const card: ShiftPayment = {
	method: 'card',
	amountCents: 977,
	tipCents: 180,
	tenderedCents: 1157,
	changeDueCents: 0,
	changeGivenCents: 0
};

describe('buildShiftReport', () => {
	it('reconciles sales, tax and tenders', () => {
		const report = buildShiftReport({
			openingFloatCents: 15_000,
			countedCashCents: 17_737,
			orders,
			payments: [cash(), card]
		});
		expect(report).toMatchObject({
			orderCount: 2,
			grossSalesCents: 4400,
			compCents: 700,
			compCount: 1,
			discountCents: 280,
			voidCents: 300,
			voidCount: 1,
			netSalesCents: 3420,
			taxCents: 294,
			cashSalesCents: 2737,
			cardSalesCents: 977,
			cardTipCents: 180,
			expectedCashCents: 17_737,
			varianceCents: 0,
			changeErrors: 0
		});
		expect(report.netSalesCents + report.taxCents).toBe(report.totalCollectedCents);
	});

	it('traces a short drawer to the change that was handed out', () => {
		const report = buildShiftReport({
			openingFloatCents: 15_000,
			countedCashCents: 17_237,
			orders: [orders[0]!],
			payments: [cash({ changeGivenCents: 1763 })]
		});
		expect(report.varianceCents).toBe(-500);
		expect(report.changeErrors).toBe(1);
		expect(report.changeAttempts).toBe(1);
		expect(report.changeErrorImpactCents).toBe(-500);
	});

	it('leaves the variance open until the drawer is counted', () => {
		const report = buildShiftReport({
			openingFloatCents: 10_000,
			countedCashCents: null,
			orders: [],
			payments: []
		});
		expect(report.expectedCashCents).toBe(10_000);
		expect(report.varianceCents).toBeNull();
	});

	it('ranks top items by quantity and skips voids', () => {
		const report = buildShiftReport({
			openingFloatCents: 0,
			countedCashCents: 0,
			orders,
			payments: [],
			topItemLimit: 2
		});
		expect(report.topItems).toEqual([
			{ name: 'Tea', qty: 3, salesCents: 900 },
			{ name: 'Burger', qty: 2, salesCents: 2800 }
		]);
	});

	it('names the variance', () => {
		expect(varianceLabel(1)).toBe('Over');
		expect(varianceLabel(-1)).toBe('Short');
		expect(varianceLabel(0)).toBe('Balanced');
	});
});
