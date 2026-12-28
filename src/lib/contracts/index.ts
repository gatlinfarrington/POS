/** Request and response shapes for every API endpoint, shared by the server and the browser. */
import { z } from 'zod';
import { DENOMINATIONS, type DenominationKey } from '../domain/money.js';
import { ALLERGENS, TABLE_STATUSES } from '../domain/order.js';

const cents = z.number().int().nonnegative().max(10_000_000);
const signedCents = z.number().int();
const id = z.string().min(1).max(64);
const pin = z.string().regex(/^\d{4}$/, 'PIN must be 4 digits');
const text = (max: number) => z.string().trim().min(1).max(max);
const iso = z.iso.datetime();

export const allergenSchema = z.enum(ALLERGENS);
export const cashModeSchema = z.enum(['practice', 'test']);
export const orderTypeSchema = z.enum(['dine_in', 'counter']);

export const discountSchema = z.discriminatedUnion('kind', [
	z.object({ kind: z.literal('percent'), value: z.number().int().min(1).max(10_000) }),
	z.object({ kind: z.literal('amount'), value: cents.min(1) })
]);
export const splitSchema = z.discriminatedUnion('mode', [
	z.object({ mode: z.literal('none') }),
	z.object({ mode: z.literal('even'), ways: z.number().int().min(2).max(12) }),
	z.object({ mode: z.literal('seat') })
]);

// ---------------------------------------------------------------- errors and simple responses

export const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
export const okSchema = z.object({ ok: z.literal(true) });

// ---------------------------------------------------------------- classroom, roster, sessions

export const classroomDto = z.object({
	id,
	name: z.string(),
	code: z.string(),
	cashMode: cashModeSchema,
	taxRateBps: z.number().int(),
	defaultFloatCents: cents,
	isDemo: z.boolean(),
	menuName: z.string()
});
export type Classroom = z.infer<typeof classroomDto>;

export const joinClassroomRequest = z.object({ code: text(12) });
export const updateClassroomRequest = z
	.object({
		name: text(60),
		code: z
			.string()
			.trim()
			.toUpperCase()
			.regex(/^[A-Z0-9-]{4,12}$/, 'Use 4 to 12 letters, numbers or dashes'),
		cashMode: cashModeSchema,
		taxRateBps: z.number().int().min(0).max(2_000),
		defaultFloatCents: cents.max(100_000)
	})
	.partial();

/** Rejects anything that looks like an email, phone number or student ID. */
const displayName = text(16).regex(
	/^[\p{L}][\p{L} .'-]*$/u,
	'Use a first name or initials only, with no numbers or email addresses'
);
export const studentDto = z.object({ id, displayName: z.string(), pin });
export type Student = z.infer<typeof studentDto>;
export const createStudentRequest = z.object({ displayName, pin: pin.optional() });
export const updateStudentRequest = z.object({ displayName, pin }).partial();

export const signInRequest = z.object({ pin });
export const posUserDto = z.object({
	role: z.enum(['server', 'manager']),
	studentId: id.nullable(),
	displayName: z.string()
});
export type PosUser = z.infer<typeof posUserDto>;

// ---------------------------------------------------------------- menu

export const modifierGroupDto = z.object({
	id,
	name: z.string(),
	required: z.boolean(),
	maxSelect: z.number().int(),
	options: z.array(z.object({ id, name: z.string(), priceCents: cents }))
});
export type ModifierGroup = z.infer<typeof modifierGroupDto>;

export const menuItemDto = z.object({
	id,
	sku: z.string(),
	name: z.string(),
	priceCents: cents,
	contains: z.array(allergenSchema),
	is86: z.boolean(),
	groups: z.array(modifierGroupDto)
});
export type MenuItem = z.infer<typeof menuItemDto>;

export const menuDto = z.object({
	id,
	templateKey: z.string(),
	name: z.string(),
	categories: z.array(z.object({ id, name: z.string(), items: z.array(menuItemDto) }))
});
export type Menu = z.infer<typeof menuDto>;

export const menuSummaryDto = z.object({
	id,
	templateKey: z.string(),
	name: z.string(),
	description: z.string(),
	active: z.boolean()
});
export type MenuSummary = z.infer<typeof menuSummaryDto>;

const modifierGroupInput = z.object({
	name: text(30),
	required: z.boolean(),
	maxSelect: z.number().int().min(1).max(12),
	options: z
		.array(z.object({ name: text(40), priceCents: cents.max(100_000) }))
		.min(1)
		.max(12)
});
export type ModifierGroupInput = z.infer<typeof modifierGroupInput>;
export const createMenuItemRequest = z.object({
	categoryId: id,
	name: text(40),
	priceCents: cents.max(100_000),
	contains: z.array(allergenSchema).default([]),
	groups: z.array(modifierGroupInput).max(8).default([])
});
export const updateMenuItemRequest = z
	.object({
		categoryId: id,
		name: text(40),
		priceCents: cents.max(100_000),
		contains: z.array(allergenSchema),
		is86: z.boolean(),
		groups: z.array(modifierGroupInput).max(8)
	})
	.partial();
export const activateMenuRequest = z.object({ menuId: id });

// ---------------------------------------------------------------- floor and orders

export const tableDto = z.object({
	id,
	number: z.number().int(),
	seats: z.number().int(),
	status: z.enum(TABLE_STATUSES),
	order: z
		.object({
			id,
			number: z.number().int(),
			partySize: z.number().int(),
			serverName: z.string(),
			totalCents: cents,
			openedAt: iso
		})
		.nullable()
});
export type FloorTable = z.infer<typeof tableDto>;

export const orderLineDto = z.object({
	id,
	menuItemId: id.nullable(),
	name: z.string(),
	unitPriceCents: cents,
	qty: z.number().int(),
	seat: z.number().int(),
	modifiers: z.array(
		z.object({ optionId: z.string(), group: z.string(), name: z.string(), priceCents: cents })
	),
	allergies: z.array(allergenSchema),
	note: z.string(),
	status: z.enum(['pending', 'fired', 'voided']),
	comped: z.boolean(),
	adjustReason: z.string().nullable(),
	ticketId: id.nullable()
});
export type OrderLine = z.infer<typeof orderLineDto>;

export const paymentDto = z.object({
	id,
	checkKey: z.string(),
	method: z.enum(['cash', 'card']),
	entry: z.enum(['tap', 'chip', 'swipe']).nullable(),
	amountCents: cents,
	tipCents: cents,
	tenderedCents: cents,
	changeDueCents: cents,
	changeGivenCents: cents,
	cashMode: cashModeSchema,
	createdAt: iso
});
export type Payment = z.infer<typeof paymentDto>;

export const orderDto = z.object({
	id,
	number: z.number().int(),
	type: orderTypeSchema,
	status: z.enum(['open', 'closed']),
	tableId: id.nullable(),
	tableNumber: z.number().int().nullable(),
	partySize: z.number().int(),
	serverName: z.string(),
	taxRateBps: z.number().int(),
	discount: discountSchema.nullable(),
	discountReason: z.string().nullable(),
	split: splitSchema,
	lines: z.array(orderLineDto),
	totals: z.object({
		grossCents: cents,
		compCents: cents,
		discountCents: cents,
		netCents: cents,
		taxCents: cents,
		totalCents: cents,
		voidCents: cents
	}),
	checks: z.array(
		z.object({
			key: z.string(),
			label: z.string(),
			totalCents: cents,
			netCents: cents,
			paidCents: cents,
			dueCents: signedCents
		})
	),
	payments: z.array(paymentDto),
	cashMode: cashModeSchema,
	scenarioRunId: id.nullable(),
	createdAt: iso,
	closedAt: iso.nullable()
});
export type Order = z.infer<typeof orderDto>;

export const orderSummaryDto = z.object({
	id,
	number: z.number().int(),
	type: orderTypeSchema,
	status: z.enum(['open', 'closed']),
	tableNumber: z.number().int().nullable(),
	serverName: z.string(),
	itemCount: z.number().int(),
	totalCents: cents,
	createdAt: iso
});
export type OrderSummary = z.infer<typeof orderSummaryDto>;

const partySize = z.number().int().min(1).max(12);
export const createOrderRequest = z.discriminatedUnion('type', [
	z.object({ type: z.literal('dine_in'), tableId: id, partySize }),
	z.object({ type: z.literal('counter') })
]);
export const listOrdersQuery = z.object({
	status: z.enum(['open', 'closed']).default('open'),
	type: orderTypeSchema.optional()
});

const lineInput = z.object({
	qty: z.number().int().min(1).max(20),
	seat: z.number().int().min(0).max(12),
	optionIds: z.array(id).max(30),
	allergies: z.array(allergenSchema),
	note: z.string().trim().max(120)
});
export const addLineRequest = lineInput.extend({ menuItemId: id });
export type AddLineRequest = z.infer<typeof addLineRequest>;
export const updateLineRequest = lineInput.partial();
export type UpdateLineRequest = z.infer<typeof updateLineRequest>;

const approval = { managerPin: pin, reason: text(60) };
export const voidLineRequest = z.object(approval);
export const compLineRequest = z.object({ ...approval, comped: z.boolean() });
export const applyDiscountRequest = z.object({ ...approval, discount: discountSchema.nullable() });
export const transferRequest = z.object({ tableId: id });
export const splitRequest = z.object({ split: splitSchema });

export const paymentRequest = z.discriminatedUnion('method', [
	z.object({
		method: z.literal('cash'),
		checkKey: z.string().max(16),
		tenderedCents: cents.min(1),
		/** Required in test mode, where the student works out the change. */
		changeGivenCents: cents.optional()
	}),
	z.object({
		method: z.literal('card'),
		checkKey: z.string().max(16),
		entry: z.enum(['tap', 'chip', 'swipe']),
		tipCents: cents.max(1_000_000)
	})
]);
export type PaymentRequest = z.infer<typeof paymentRequest>;
export const paymentResultDto = z.object({
	order: orderDto,
	payment: paymentDto,
	changeCorrect: z.boolean().nullable()
});
export type PaymentResult = z.infer<typeof paymentResultDto>;

// ---------------------------------------------------------------- kitchen display

export const ticketDto = z.object({
	id,
	orderId: id,
	orderNumber: z.number().int(),
	round: z.number().int(),
	type: orderTypeSchema,
	tableNumber: z.number().int().nullable(),
	serverName: z.string(),
	status: z.enum(['active', 'ready']),
	firedAt: iso,
	readyAt: iso.nullable(),
	lines: z.array(
		z.object({
			id,
			name: z.string(),
			qty: z.number().int(),
			seat: z.number().int(),
			modifiers: z.array(z.string()),
			allergies: z.array(allergenSchema),
			note: z.string(),
			voided: z.boolean()
		})
	)
});
export type KitchenTicket = z.infer<typeof ticketDto>;

export const kdsSnapshotDto = z.object({
	serverTime: iso,
	active: z.array(ticketDto),
	completed: z.array(ticketDto)
});
export type KdsSnapshot = z.infer<typeof kdsSnapshotDto>;

/** Pushed over /api/kds/stream. */
export const realtimeEventSchema = z.discriminatedUnion('type', [
	z.object({ type: z.literal('snapshot'), snapshot: kdsSnapshotDto }),
	z.object({ type: z.literal('ticket'), ticket: ticketDto, change: z.enum(['fired', 'ready', 'recalled', 'updated']) }),
	z.object({ type: z.literal('floor') }),
	z.object({ type: z.literal('menu') }),
	z.object({ type: z.literal('settings') }),
	z.object({ type: z.literal('reset') })
]);
export type RealtimeEvent = z.infer<typeof realtimeEventSchema>;

// ---------------------------------------------------------------- shifts

export const drawerCountSchema = z.partialRecord(
	z.enum(DENOMINATIONS.map((d) => d.key) as [DenominationKey, ...DenominationKey[]]),
	z.number().int().min(0).max(9_999)
);

export const shiftReportDto = z.object({
	orderCount: z.number().int(),
	grossSalesCents: cents,
	compCents: cents,
	compCount: z.number().int(),
	discountCents: cents,
	voidCents: cents,
	voidCount: z.number().int(),
	netSalesCents: cents,
	taxCents: cents,
	totalCollectedCents: cents,
	cashSalesCents: cents,
	cardSalesCents: cents,
	cardTipCents: cents,
	cashPaymentCount: z.number().int(),
	cardPaymentCount: z.number().int(),
	openingFloatCents: cents,
	expectedCashCents: cents,
	countedCashCents: cents.nullable(),
	varianceCents: signedCents.nullable(),
	changeAttempts: z.number().int(),
	changeErrors: z.number().int(),
	changeErrorImpactCents: signedCents,
	topItems: z.array(z.object({ name: z.string(), qty: z.number().int(), salesCents: cents }))
});

export const shiftDto = z.object({
	id,
	number: z.number().int(),
	status: z.enum(['open', 'closed', 'reset']),
	openingFloatCents: cents,
	countedBy: z.string().nullable(),
	openedAt: iso,
	closedAt: iso.nullable(),
	report: shiftReportDto.nullable()
});
export type Shift = z.infer<typeof shiftDto>;

/** The open drawer. Expected cash is left out so the count stays blind. */
export const openShiftDto = z.object({
	id,
	number: z.number().int(),
	openingFloatCents: cents,
	openedAt: iso,
	closedOrderCount: z.number().int(),
	openOrders: z.array(z.object({ id, label: z.string(), serverName: z.string() }))
});
export type OpenShift = z.infer<typeof openShiftDto>;
export const shiftOverviewDto = z.object({
	open: openShiftDto.nullable(),
	history: z.array(shiftDto)
});
export type ShiftOverview = z.infer<typeof shiftOverviewDto>;

export const openShiftRequest = z.object({ openingFloatCents: cents.max(1_000_000) });
export const closeShiftRequest = z.object({ countedBy: displayName, drawer: drawerCountSchema });

// ---------------------------------------------------------------- scenarios

export const scenarioDto = z.object({
	id,
	title: z.string(),
	brief: z.string(),
	steps: z.array(z.string()),
	level: z.enum(['Foundation', 'Proficient', 'Advanced']),
	standards: z.array(z.string()),
	menuName: z.string(),
	serviceType: orderTypeSchema,
	/** Null when it can be run on the active menu, otherwise the reason it cannot. */
	unavailableReason: z.string().nullable()
});
export type Scenario = z.infer<typeof scenarioDto>;

export const gradeResultDto = z.object({
	score: z.number().int(),
	passed: z.boolean(),
	criteria: z.array(
		z.object({
			key: z.string(),
			label: z.string(),
			standard: z.string(),
			points: z.number().int(),
			passed: z.boolean(),
			critical: z.boolean(),
			expected: z.string(),
			actual: z.string()
		})
	)
});

export const scenarioRunDto = z.object({
	id,
	scenarioId: id,
	scenarioTitle: z.string(),
	studentName: z.string(),
	orderId: id.nullable(),
	status: z.enum(['in_progress', 'graded', 'abandoned']),
	result: gradeResultDto.nullable(),
	startedAt: iso,
	gradedAt: iso.nullable()
});
export type ScenarioRun = z.infer<typeof scenarioRunDto>;

export const startScenarioRequest = z.object({ scenarioId: id });
export const gradebookDto = z.object({ runs: z.array(scenarioRunDto) });
