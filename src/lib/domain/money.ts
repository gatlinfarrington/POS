/**
 * Integer-cent currency math. Every amount in the system is a whole number of cents and every rate
 * is a whole number of basis points (1% = 100 bps), so no dollar value is ever a float.
 */

export type Cents = number;
export type BasisPoints = number;

export const BPS_SCALE = 10_000;

export function assertCents(value: number, label = 'amount'): void {
	if (!Number.isSafeInteger(value)) {
		throw new RangeError(`${label} must be a whole number of cents, received ${value}`);
	}
}

export function formatCents(cents: Cents): string {
	assertCents(cents);
	const absolute = Math.abs(cents);
	const dollars = Math.floor(absolute / 100).toLocaleString('en-US');
	const remainder = String(absolute % 100).padStart(2, '0');
	return `${cents < 0 ? '-' : ''}$${dollars}.${remainder}`;
}

/** Parses "12", "12.5", "$1,234.56". Returns null for anything that is not a dollar amount. */
export function parseDollars(input: string): Cents | null {
	const cleaned = input.trim().replace(/^\$/, '').replace(/,/g, '');
	const match = /^(\d{1,7})?(?:\.(\d{0,2}))?$/.exec(cleaned);
	if (!match || (match[1] === undefined && !match[2])) return null;
	return Number(match[1] ?? 0) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

export function sumCents(values: readonly Cents[]): Cents {
	return values.reduce((total, value) => total + value, 0);
}

/** Applies a rate to an amount, rounding half up to the nearest cent. */
export function applyRate(amount: Cents, rate: BasisPoints): Cents {
	assertCents(amount);
	assertCents(rate, 'rate');
	const sign = amount < 0 ? -1 : 1;
	return sign * Math.floor((Math.abs(amount) * rate + BPS_SCALE / 2) / BPS_SCALE);
}

export function calculateTax(taxable: Cents, rate: BasisPoints): Cents {
	return applyRate(Math.max(0, taxable), rate);
}

export function calculateTip(base: Cents, rate: BasisPoints): Cents {
	return applyRate(Math.max(0, base), rate);
}

export type Discount =
	| { kind: 'percent'; value: BasisPoints }
	| { kind: 'amount'; value: Cents };

/** A discount can never take a check below zero. */
export function calculateDiscount(subtotal: Cents, discount: Discount | null): Cents {
	if (!discount || subtotal <= 0) return 0;
	const raw = discount.kind === 'percent' ? applyRate(subtotal, discount.value) : discount.value;
	return Math.min(subtotal, Math.max(0, raw));
}

/** Splits evenly. Leftover pennies go to the first checks, so the parts always sum to the total. */
export function splitEvenly(total: Cents, ways: number): Cents[] {
	assertCents(total);
	if (!Number.isInteger(ways) || ways < 1) throw new RangeError('ways must be a positive integer');
	const base = Math.floor(total / ways);
	const remainder = total - base * ways;
	return Array.from({ length: ways }, (_, index) => base + (index < remainder ? 1 : 0));
}

/**
 * Shares an amount in proportion to weights using the largest-remainder method, so the parts always
 * sum to the total. Ties go to the earlier share.
 */
export function allocate(total: Cents, weights: readonly number[]): Cents[] {
	assertCents(total);
	if (weights.length === 0) return [];
	const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
	if (weightSum <= 0) return splitEvenly(total, weights.length);

	const shares = weights.map((weight, index) => {
		const numerator = total * weight;
		const floor = Math.floor(numerator / weightSum);
		return { index, floor, remainder: numerator - floor * weightSum };
	});
	let leftover = total - sumCents(shares.map((share) => share.floor));
	const result = shares.map((share) => share.floor);
	for (const share of [...shares].sort((a, b) => b.remainder - a.remainder || a.index - b.index)) {
		if (leftover <= 0) break;
		result[share.index]! += 1;
		leftover -= 1;
	}
	return result;
}

export interface SeatCharge {
	/** 0 means the item is shared by the whole table. */
	seat: number;
	cents: Cents;
}

export interface SeatShare {
	seat: number;
	/** This seat's part of the shared items. Included in the subtotal. */
	shared: Cents;
	subtotal: Cents;
	discount: Cents;
	tax: Cents;
	total: Cents;
}

/**
 * Splits a check by seat. Shared items are divided evenly between the seats that ordered, then the
 * order-level discount and tax are allocated so the seat totals add up to the original check.
 */
export function splitBySeat(
	charges: readonly SeatCharge[],
	orderDiscount: Cents,
	orderTax: Cents
): SeatShare[] {
	const seats = [...new Set(charges.map((charge) => charge.seat))]
		.filter((seat) => seat > 0)
		.sort((a, b) => a - b);
	const shared = sumCents(charges.filter((charge) => charge.seat <= 0).map((c) => c.cents));
	if (seats.length === 0) seats.push(1);

	const sharedParts = splitEvenly(shared, seats.length);
	const subtotals = seats.map(
		(seat, index) =>
			sumCents(charges.filter((charge) => charge.seat === seat).map((c) => c.cents)) +
			sharedParts[index]!
	);
	const discounts = allocate(orderDiscount, subtotals);
	const nets = subtotals.map((subtotal, index) => subtotal - discounts[index]!);
	const taxes = allocate(orderTax, nets);

	return seats.map((seat, index) => ({
		seat,
		shared: sharedParts[index]!,
		subtotal: subtotals[index]!,
		discount: discounts[index]!,
		tax: taxes[index]!,
		total: nets[index]! + taxes[index]!
	}));
}

export interface CashTender {
	/** How much of the balance this tender pays off. */
	applied: Cents;
	changeDue: Cents;
}

/** Cash below the balance is a partial payment. Cash above it earns change. */
export function tenderCash(balance: Cents, tendered: Cents): CashTender {
	assertCents(balance, 'balance');
	assertCents(tendered, 'tendered');
	return {
		applied: Math.min(balance, tendered),
		changeDue: Math.max(0, tendered - balance)
	};
}

export interface ChangeCheck {
	correct: boolean;
	/** Positive when too much was handed back, negative when the guest was shorted. */
	varianceCents: Cents;
}

export function checkChange(changeDue: Cents, changeGiven: Cents): ChangeCheck {
	const varianceCents = changeGiven - changeDue;
	return { correct: varianceCents === 0, varianceCents };
}

export const DENOMINATIONS = [
	{ key: 'hundreds', label: '$100', cents: 10_000 },
	{ key: 'fifties', label: '$50', cents: 5_000 },
	{ key: 'twenties', label: '$20', cents: 2_000 },
	{ key: 'tens', label: '$10', cents: 1_000 },
	{ key: 'fives', label: '$5', cents: 500 },
	{ key: 'ones', label: '$1', cents: 100 },
	{ key: 'quarters', label: '25¢', cents: 25 },
	{ key: 'dimes', label: '10¢', cents: 10 },
	{ key: 'nickels', label: '5¢', cents: 5 },
	{ key: 'pennies', label: '1¢', cents: 1 }
] as const;

export type DenominationKey = (typeof DENOMINATIONS)[number]['key'];
export type DrawerCount = Partial<Record<DenominationKey, number>>;

export function countDrawer(count: DrawerCount): Cents {
	return sumCents(DENOMINATIONS.map(({ key, cents }) => (count[key] ?? 0) * cents));
}

/** The fewest bills and coins that make up an amount: how a cashier counts change back. */
export function changeBreakdown(amount: Cents): { label: string; cents: Cents; count: number }[] {
	assertCents(amount);
	let remaining = Math.max(0, amount);
	return DENOMINATIONS.flatMap(({ label, cents }) => {
		const count = Math.floor(remaining / cents);
		remaining -= count * cents;
		return count > 0 ? [{ label, cents, count }] : [];
	});
}
