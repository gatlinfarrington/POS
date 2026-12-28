import { describe, expect, it } from 'vitest';
import { sumCents } from './money.js';
import {
	buildChecks,
	calculateTotals,
	effectiveCashMode,
	formatElapsed,
	seatShares,
	ticketUrgency,
	type PricedLine
} from './order.js';

const line = (overrides: Partial<PricedLine> = {}): PricedLine => ({
	unitPriceCents: 1000,
	qty: 1,
	seat: 1,
	status: 'fired',
	comped: false,
	...overrides
});

describe('calculateTotals', () => {
	it('discounts after comps and taxes what is left', () => {
		const totals = calculateTotals(
			[
				line({ unitPriceCents: 1450, qty: 2 }),
				line({ unitPriceCents: 600, comped: true }),
				line({ unitPriceCents: 900, status: 'voided' })
			],
			{ kind: 'percent', value: 1500 },
			860
		);
		expect(totals).toEqual({
			grossCents: 3500,
			compCents: 600,
			discountCents: 435,
			netCents: 2465,
			taxCents: 212,
			totalCents: 2677,
			voidCents: 900
		});
	});

	it('charges nothing for a fully comped order', () => {
		expect(calculateTotals([line({ comped: true })], null, 860).totalCents).toBe(0);
	});
});

describe('buildChecks', () => {
	const lines = [
		line({ unitPriceCents: 1333, seat: 1 }),
		line({ unitPriceCents: 1789, seat: 2 }),
		line({ unitPriceCents: 700, seat: 0 }),
		line({ unitPriceCents: 500, seat: 2, comped: true })
	];
	const totals = calculateTotals(lines, { kind: 'percent', value: 1500 }, 860);

	it.each([
		{ mode: 'none' as const },
		{ mode: 'even' as const, ways: 3 },
		{ mode: 'seat' as const }
	])('checks add up to the order for $mode', (split) => {
		const checks = buildChecks(lines, totals, split, []);
		expect(sumCents(checks.map((c) => c.totalCents))).toBe(totals.totalCents);
		expect(sumCents(checks.map((c) => c.netCents))).toBe(totals.netCents);
	});

	it('itemizes each seat, including its part of shared items', () => {
		const [first, second] = seatShares(lines, totals);
		expect(first).toMatchObject({ seat: 1, shared: 350, subtotal: 1683 });
		expect(second).toMatchObject({ seat: 2, shared: 350, subtotal: 2139 });
		for (const share of [first!, second!]) {
			expect(share.subtotal - share.discount + share.tax).toBe(share.total);
		}
	});

	it('tracks payments against their own check', () => {
		const checks = buildChecks(lines, totals, { mode: 'even', ways: 2 }, [
			{ checkKey: 'even-1', amountCents: 500 }
		]);
		expect(checks[0]!.dueCents).toBe(checks[0]!.totalCents - 500);
		expect(checks[1]!.dueCents).toBe(checks[1]!.totalCents);
	});
});

describe('kitchen timing and cash mode', () => {
	it('turns amber at 8 minutes and red at 12', () => {
		expect(ticketUrgency(479)).toBe('normal');
		expect(ticketUrgency(480)).toBe('warning');
		expect(ticketUrgency(719)).toBe('warning');
		expect(ticketUrgency(720)).toBe('overdue');
	});

	it('formats elapsed time', () => {
		expect(formatElapsed(5)).toBe('0:05');
		expect(formatElapsed(754)).toBe('12:34');
		expect(formatElapsed(3_725)).toBe('1:02:05');
		expect(formatElapsed(-3)).toBe('0:00');
	});

	it('always hides change during a graded scenario', () => {
		expect(effectiveCashMode('practice', false)).toBe('practice');
		expect(effectiveCashMode('practice', true)).toBe('test');
	});
});
