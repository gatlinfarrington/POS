import { brand } from '#lib/config/brand.js';
import type { Payment } from '#lib/contracts/index.js';
import type { Discount } from '#lib/domain/money.js';
import { formatCents } from '#lib/domain/money.js';
import type { Allergen, TableStatus } from '#lib/domain/order.js';
import * as time from '#lib/domain/time.js';

export const money = formatCents;
/** An amount taken off a total. Zero has no minus sign. */
export const deduction = (cents: number) => (cents > 0 ? `-${money(cents)}` : money(0));
export const dateTime = (iso: string) => time.formatDateTime(iso, brand.timeZone);
export const clock = (iso: string) => time.formatTime(iso, brand.timeZone);

/** 810 becomes "8.1%". */
export const percent = (bps: number) => `${Number((bps / 100).toFixed(2))}%`;

export const allergenLabel: Record<Allergen, string> = {
	gluten: 'Gluten',
	nuts: 'Nuts',
	dairy: 'Dairy',
	shellfish: 'Shellfish'
};

export const tableStatusLabel: Record<TableStatus, string> = {
	available: 'Available',
	seated: 'Seated',
	fired: 'Fired',
	ready: 'Food ready',
	check_dropped: 'Check dropped',
	dirty: 'Dirty'
};

export const orderLabel = (order: { tableNumber: number | null; number: number }) =>
	order.tableNumber ? `Table ${order.tableNumber}` : `Order #${order.number}`;

export const seatLabel = (seat: number) => (seat === 0 ? 'Shared' : `Seat ${seat}`);

export const discountLabel = (discount: Discount) =>
	discount.kind === 'percent' ? `${percent(discount.value)} discount` : 'Discount';

export const paymentLabel = (payment: Pick<Payment, 'method' | 'entry'>) =>
	payment.method === 'cash' ? 'Cash' : `Card (${payment.entry ?? 'tap'})`;
