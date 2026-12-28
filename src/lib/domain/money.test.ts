import { describe, expect, it } from 'vitest';
import {
	allocate,
	applyRate,
	calculateDiscount,
	calculateTax,
	calculateTip,
	changeBreakdown,
	checkChange,
	countDrawer,
	formatCents,
	parseDollars,
	splitBySeat,
	splitEvenly,
	sumCents,
	tenderCash
} from './money.js';

describe('formatting and parsing', () => {
	it('formats cents without floating point artifacts', () => {
		expect(formatCents(0)).toBe('$0.00');
		expect(formatCents(5)).toBe('$0.05');
		expect(formatCents(123_456_789)).toBe('$1,234,567.89');
		expect(formatCents(-250)).toBe('-$2.50');
		expect(() => formatCents(10.5)).toThrow(RangeError);
	});

	it('parses dollar strings into exact cents', () => {
		expect(parseDollars('19.99')).toBe(1999);
		expect(parseDollars('$1,234.5')).toBe(123_450);
		expect(parseDollars('.07')).toBe(7);
		expect(parseDollars('0')).toBe(0);
		for (const bad of ['', '.', 'abc', '1.234', '-5', '1e3']) expect(parseDollars(bad)).toBeNull();
	});
});

describe('rates', () => {
	it('rounds half a cent up', () => {
		expect(applyRate(50, 100)).toBe(1); // 0.5 cents
		expect(applyRate(49, 100)).toBe(0);
		expect(applyRate(-50, 100)).toBe(-1);
	});

	it('calculates tax on the taxable amount only', () => {
		expect(calculateTax(1000, 860)).toBe(86);
		expect(calculateTax(1999, 860)).toBe(172); // 171.914
		expect(calculateTax(-500, 860)).toBe(0);
	});

	it('avoids the classic float error on 1.005', () => {
		expect(applyRate(100, 10_050)).toBe(101); // 1.005 * 100 is 100.49999 in floats
	});

	it('calculates common tips', () => {
		expect(calculateTip(4567, 1500)).toBe(685);
		expect(calculateTip(4567, 1800)).toBe(822);
		expect(calculateTip(4567, 2000)).toBe(913);
		expect(calculateTip(4567, 0)).toBe(0);
	});

	it('caps discounts at the subtotal', () => {
		expect(calculateDiscount(2000, { kind: 'percent', value: 1500 })).toBe(300);
		expect(calculateDiscount(2000, { kind: 'amount', value: 5000 })).toBe(2000);
		expect(calculateDiscount(0, { kind: 'amount', value: 500 })).toBe(0);
		expect(calculateDiscount(2000, null)).toBe(0);
	});
});

describe('check splitting', () => {
	it('gives leftover pennies to the first checks', () => {
		expect(splitEvenly(1000, 3)).toEqual([334, 333, 333]);
		expect(splitEvenly(1001, 2)).toEqual([501, 500]);
		expect(splitEvenly(2, 4)).toEqual([1, 1, 0, 0]);
		expect(() => splitEvenly(100, 0)).toThrow(RangeError);
	});

	it('always sums back to the original amount', () => {
		for (let total = 0; total < 500; total += 7) {
			for (let ways = 1; ways <= 12; ways += 1) {
				expect(sumCents(splitEvenly(total, ways))).toBe(total);
			}
		}
	});

	it('allocates by weight without losing a cent', () => {
		expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
		expect(allocate(172, [1200, 799])).toEqual([103, 69]);
		expect(allocate(50, [0, 0])).toEqual([25, 25]);
		expect(sumCents(allocate(997, [13, 29, 1, 700]))).toBe(997);
	});

	it('splits by seat and shares table items', () => {
		const shares = splitBySeat(
			[
				{ seat: 1, cents: 1800 },
				{ seat: 2, cents: 2400 },
				{ seat: 0, cents: 901 }
			],
			500,
			396
		);
		expect(shares.map((s) => s.subtotal)).toEqual([2251, 2850]);
		expect(sumCents(shares.map((s) => s.discount))).toBe(500);
		expect(sumCents(shares.map((s) => s.tax))).toBe(396);
		expect(sumCents(shares.map((s) => s.total))).toBe(5101 - 500 + 396);
	});

	it('puts everything on seat 1 when only shared items exist', () => {
		expect(splitBySeat([{ seat: 0, cents: 700 }], 0, 60)).toEqual([
			{ seat: 1, shared: 700, subtotal: 700, discount: 0, tax: 60, total: 760 }
		]);
	});
});

describe('cash handling', () => {
	it('gives change when the guest overpays', () => {
		expect(tenderCash(3217, 4000)).toEqual({ applied: 3217, changeDue: 783 });
		expect(tenderCash(2000, 2000)).toEqual({ applied: 2000, changeDue: 0 });
	});

	it('treats a short tender as a partial payment', () => {
		expect(tenderCash(4550, 2000)).toEqual({ applied: 2000, changeDue: 0 });
	});

	it('scores the change a student hands back to the cent', () => {
		expect(checkChange(783, 783)).toEqual({ correct: true, varianceCents: 0 });
		expect(checkChange(783, 793)).toEqual({ correct: false, varianceCents: 10 });
		expect(checkChange(783, 782)).toEqual({ correct: false, varianceCents: -1 });
	});

	it('breaks change into the fewest bills and coins', () => {
		const breakdown = changeBreakdown(3_792);
		expect(breakdown.map((d) => `${d.count}x${d.label}`)).toEqual([
			'1x$20', '1x$10', '1x$5', '2x$1', '3x25¢', '1x10¢', '1x5¢', '2x1¢'
		]);
		expect(sumCents(breakdown.map((d) => d.cents * d.count))).toBe(3_792);
	});

	it('totals a drawer count', () => {
		expect(countDrawer({ twenties: 5, ones: 12, quarters: 7, pennies: 3 })).toBe(11_378);
		expect(countDrawer({})).toBe(0);
	});
});
