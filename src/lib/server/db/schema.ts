import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import type { GradeResult, ScenarioSpec } from '../../domain/grading.js';
import type { DrawerCount } from '../../domain/money.js';
import type { Allergen } from '../../domain/order.js';
import type { ShiftReport } from '../../domain/reconciliation.js';

const id = () =>
	text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID());
const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });
const createdAt = () =>
	timestamp('created_at')
		.notNull()
		.$defaultFn(() => new Date());
const flag = (name: string) => integer(name, { mode: 'boolean' }).notNull().default(false);

export interface LineModifier {
	optionId: string;
	group: string;
	name: string;
	priceCents: number;
}

export const classrooms = sqliteTable('classrooms', {
	id: id(),
	name: text('name').notNull(),
	code: text('code').notNull().unique(),
	managerPin: text('manager_pin').notNull(),
	cashMode: text('cash_mode', { enum: ['practice', 'test'] }).notNull().default('practice'),
	taxRateBps: integer('tax_rate_bps').notNull(),
	defaultFloatCents: integer('default_float_cents').notNull(),
	activeMenuId: text('active_menu_id'),
	isDemo: flag('is_demo'),
	createdAt: createdAt()
});

export const students = sqliteTable(
	'students',
	{
		id: id(),
		classroomId: text('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		displayName: text('display_name').notNull(),
		pin: text('pin').notNull(),
		createdAt: createdAt()
	},
	(t) => [uniqueIndex('students_classroom_pin').on(t.classroomId, t.pin)]
);

export const sessions = sqliteTable('sessions', {
	/** SHA-256 of the cookie token, so a leaked database cannot be used to sign in. */
	id: text('id').primaryKey(),
	classroomId: text('classroom_id')
		.notNull()
		.references(() => classrooms.id, { onDelete: 'cascade' }),
	role: text('role', { enum: ['server', 'manager', 'teacher'] }).notNull(),
	studentId: text('student_id').references(() => students.id, { onDelete: 'cascade' }),
	expiresAt: timestamp('expires_at').notNull()
});

export const menus = sqliteTable(
	'menus',
	{
		id: id(),
		classroomId: text('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		templateKey: text('template_key').notNull(),
		name: text('name').notNull(),
		description: text('description').notNull()
	},
	(t) => [uniqueIndex('menus_classroom_template').on(t.classroomId, t.templateKey)]
);

export const menuCategories = sqliteTable(
	'menu_categories',
	{
		id: id(),
		menuId: text('menu_id')
			.notNull()
			.references(() => menus.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		position: integer('position').notNull()
	},
	(t) => [index('menu_categories_menu').on(t.menuId)]
);

export const menuItems = sqliteTable(
	'menu_items',
	{
		id: id(),
		categoryId: text('category_id')
			.notNull()
			.references(() => menuCategories.id, { onDelete: 'cascade' }),
		/** Stable key that scenarios grade against, so renaming a dish does not break them. */
		sku: text('sku').notNull(),
		name: text('name').notNull(),
		priceCents: integer('price_cents').notNull(),
		contains: text('contains', { mode: 'json' }).$type<Allergen[]>().notNull().default(sql`'[]'`),
		is86: flag('is_86'),
		position: integer('position').notNull()
	},
	(t) => [index('menu_items_category').on(t.categoryId)]
);

export const modifierGroups = sqliteTable(
	'modifier_groups',
	{
		id: id(),
		menuItemId: text('menu_item_id')
			.notNull()
			.references(() => menuItems.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		required: flag('required'),
		maxSelect: integer('max_select').notNull(),
		position: integer('position').notNull()
	},
	(t) => [index('modifier_groups_item').on(t.menuItemId)]
);

export const modifierOptions = sqliteTable(
	'modifier_options',
	{
		id: id(),
		groupId: text('group_id')
			.notNull()
			.references(() => modifierGroups.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		priceCents: integer('price_cents').notNull().default(0),
		position: integer('position').notNull()
	},
	(t) => [index('modifier_options_group').on(t.groupId)]
);

export const diningTables = sqliteTable(
	'dining_tables',
	{
		id: id(),
		classroomId: text('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		number: integer('number').notNull(),
		seats: integer('seats').notNull(),
		status: text('status', {
			enum: ['available', 'seated', 'fired', 'ready', 'check_dropped', 'dirty']
		})
			.notNull()
			.default('available')
	},
	(t) => [uniqueIndex('dining_tables_number').on(t.classroomId, t.number)]
);

export const shifts = sqliteTable(
	'shifts',
	{
		id: id(),
		classroomId: text('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		number: integer('number').notNull(),
		status: text('status', { enum: ['open', 'closed', 'reset'] }).notNull().default('open'),
		openingFloatCents: integer('opening_float_cents').notNull(),
		countedBy: text('counted_by'),
		drawerCount: text('drawer_count', { mode: 'json' }).$type<DrawerCount>(),
		/** Frozen at close so later menu or tax edits never rewrite history. */
		report: text('report', { mode: 'json' }).$type<ShiftReport>(),
		openedAt: timestamp('opened_at')
			.notNull()
			.$defaultFn(() => new Date()),
		closedAt: timestamp('closed_at')
	},
	(t) => [
		uniqueIndex('shifts_number').on(t.classroomId, t.number),
		uniqueIndex('shifts_one_open')
			.on(t.classroomId)
			.where(sql`status = 'open'`)
	]
);

export const orders = sqliteTable(
	'orders',
	{
		id: id(),
		classroomId: text('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		shiftId: text('shift_id')
			.notNull()
			.references(() => shifts.id, { onDelete: 'cascade' }),
		number: integer('number').notNull(),
		type: text('type', { enum: ['dine_in', 'counter'] }).notNull(),
		status: text('status', { enum: ['open', 'closed'] }).notNull().default('open'),
		tableId: text('table_id').references(() => diningTables.id, { onDelete: 'set null' }),
		tableNumber: integer('table_number'),
		partySize: integer('party_size').notNull(),
		studentId: text('student_id').references(() => students.id, { onDelete: 'set null' }),
		serverName: text('server_name').notNull(),
		taxRateBps: integer('tax_rate_bps').notNull(),
		discountKind: text('discount_kind', { enum: ['percent', 'amount'] }),
		discountValue: integer('discount_value'),
		discountReason: text('discount_reason'),
		splitMode: text('split_mode', { enum: ['none', 'even', 'seat'] }).notNull().default('none'),
		splitWays: integer('split_ways'),
		createdAt: createdAt(),
		closedAt: timestamp('closed_at')
	},
	(t) => [
		uniqueIndex('orders_shift_number').on(t.shiftId, t.number),
		uniqueIndex('orders_one_open_per_table')
			.on(t.tableId)
			.where(sql`status = 'open'`),
		index('orders_classroom_status').on(t.classroomId, t.status)
	]
);

export const tickets = sqliteTable(
	'tickets',
	{
		id: id(),
		classroomId: text('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		orderId: text('order_id')
			.notNull()
			.references(() => orders.id, { onDelete: 'cascade' }),
		/** Which round this is for the order: 1 for the first fire, 2 for the next. */
		round: integer('round').notNull(),
		status: text('status', { enum: ['active', 'ready'] }).notNull().default('active'),
		firedAt: timestamp('fired_at')
			.notNull()
			.$defaultFn(() => new Date()),
		readyAt: timestamp('ready_at')
	},
	(t) => [index('tickets_classroom_status').on(t.classroomId, t.status), index('tickets_order').on(t.orderId)]
);

export const orderLines = sqliteTable(
	'order_lines',
	{
		id: id(),
		orderId: text('order_id')
			.notNull()
			.references(() => orders.id, { onDelete: 'cascade' }),
		ticketId: text('ticket_id').references(() => tickets.id, { onDelete: 'set null' }),
		menuItemId: text('menu_item_id').references(() => menuItems.id, { onDelete: 'set null' }),
		sku: text('sku').notNull(),
		name: text('name').notNull(),
		unitPriceCents: integer('unit_price_cents').notNull(),
		qty: integer('qty').notNull(),
		seat: integer('seat').notNull(),
		modifiers: text('modifiers', { mode: 'json' }).$type<LineModifier[]>().notNull(),
		allergies: text('allergies', { mode: 'json' }).$type<Allergen[]>().notNull(),
		note: text('note').notNull().default(''),
		status: text('status', { enum: ['pending', 'fired', 'voided'] }).notNull().default('pending'),
		comped: flag('comped'),
		adjustReason: text('adjust_reason'),
		position: integer('position').notNull()
	},
	(t) => [index('order_lines_order').on(t.orderId), index('order_lines_ticket').on(t.ticketId)]
);

export const payments = sqliteTable(
	'payments',
	{
		id: id(),
		orderId: text('order_id')
			.notNull()
			.references(() => orders.id, { onDelete: 'cascade' }),
		checkKey: text('check_key').notNull(),
		method: text('method', { enum: ['cash', 'card'] }).notNull(),
		entry: text('entry', { enum: ['tap', 'chip', 'swipe'] }),
		amountCents: integer('amount_cents').notNull(),
		tipCents: integer('tip_cents').notNull().default(0),
		tenderedCents: integer('tendered_cents').notNull(),
		changeDueCents: integer('change_due_cents').notNull().default(0),
		changeGivenCents: integer('change_given_cents').notNull().default(0),
		cashMode: text('cash_mode', { enum: ['practice', 'test'] }).notNull(),
		createdAt: createdAt()
	},
	(t) => [index('payments_order').on(t.orderId)]
);

export const scenarios = sqliteTable('scenarios', {
	id: text('id').primaryKey(),
	title: text('title').notNull(),
	brief: text('brief').notNull(),
	steps: text('steps', { mode: 'json' }).$type<string[]>().notNull(),
	level: text('level', { enum: ['Foundation', 'Proficient', 'Advanced'] }).notNull(),
	standards: text('standards', { mode: 'json' }).$type<string[]>().notNull(),
	templateKey: text('template_key').notNull(),
	spec: text('spec', { mode: 'json' }).$type<ScenarioSpec>().notNull(),
	position: integer('position').notNull()
});

export const scenarioRuns = sqliteTable(
	'scenario_runs',
	{
		id: id(),
		classroomId: text('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		scenarioId: text('scenario_id')
			.notNull()
			.references(() => scenarios.id),
		studentId: text('student_id').references(() => students.id, { onDelete: 'set null' }),
		/** Snapshot, so the gradebook survives a student leaving the roster. */
		studentName: text('student_name').notNull(),
		orderId: text('order_id').references(() => orders.id, { onDelete: 'set null' }),
		status: text('status', { enum: ['in_progress', 'graded', 'abandoned'] })
			.notNull()
			.default('in_progress'),
		result: text('result', { mode: 'json' }).$type<GradeResult>(),
		startedAt: timestamp('started_at')
			.notNull()
			.$defaultFn(() => new Date()),
		gradedAt: timestamp('graded_at')
	},
	(t) => [index('scenario_runs_classroom').on(t.classroomId, t.status), index('scenario_runs_order').on(t.orderId)]
);
