import type {
	AddLineRequest,
	Classroom,
	FloorTable,
	Menu,
	MenuItem,
	MenuSummary,
	ModifierGroupInput,
	Order,
	OrderSummary,
	PaymentRequest,
	PaymentResult,
	PosUser,
	KitchenTicket,
	Scenario,
	ScenarioRun,
	Shift,
	ShiftOverview,
	Student,
	UpdateLineRequest
} from '#lib/contracts/index.js';
import type { Discount, DrawerCount } from '#lib/domain/money.js';
import type { Allergen, CashMode, Split } from '#lib/domain/order.js';

export class ApiError extends Error {
	constructor(
		readonly status: number,
		readonly code: string,
		message: string
	) {
		super(message);
	}
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
	let response: Response;
	try {
		response = await fetch(`/api/${path}`, {
			method,
			...(body === undefined
				? {}
				: { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
		});
	} catch {
		throw new ApiError(0, 'offline', 'No connection. Check the Wi-Fi and try again.');
	}
	const data = await response.json().catch(() => null);
	if (!response.ok) {
		const error = data?.error;
		throw new ApiError(
			response.status,
			error?.code ?? 'unknown',
			error?.message ?? 'Something went wrong. Try again.'
		);
	}
	return data as T;
}

const get = <T>(path: string) => request<T>('GET', path);
const post = <T>(path: string, body?: unknown) => request<T>('POST', path, body);
const patch = <T>(path: string, body: unknown) => request<T>('PATCH', path, body);
const remove = <T>(path: string) => request<T>('DELETE', path);

export interface ManagerApproval {
	managerPin: string;
	reason: string;
}

export interface MenuItemInput {
	categoryId: string;
	name: string;
	priceCents: number;
	contains: Allergen[];
	groups: ModifierGroupInput[];
}

export const api = {
	classroom: () => get<Classroom>('classroom'),
	joinClassroom: (code: string) => post<Classroom>('classroom/join', { code }),
	updateClassroom: (
		changes: Partial<{
			name: string;
			code: string;
			cashMode: CashMode;
			taxRateBps: number;
			defaultFloatCents: number;
		}>
	) => patch<Classroom>('classroom', changes),

	signInToPos: (pin: string) => post<PosUser>('session/pos', { pin }),
	signOutOfPos: () => remove('session/pos'),
	signInTeacher: (pin: string) => post('session/teacher', { pin }),
	signOutTeacher: () => remove('session/teacher'),

	students: () => get<Student[]>('students'),
	addStudent: (input: { displayName: string; pin?: string }) => post<Student>('students', input),
	updateStudent: (id: string, changes: { displayName?: string; pin?: string }) =>
		patch<Student>(`students/${id}`, changes),
	removeStudent: (id: string) => remove(`students/${id}`),

	menu: () => get<Menu>('menu'),
	menus: () => get<MenuSummary[]>('menu/templates'),
	activateMenu: (menuId: string) => post<Menu>('menu/templates', { menuId }),
	createMenuItem: (input: MenuItemInput) => post<MenuItem>('menu/items', input),
	updateMenuItem: (id: string, changes: Partial<MenuItemInput & { is86: boolean }>) =>
		patch<MenuItem>(`menu/items/${id}`, changes),
	removeMenuItem: (id: string) => remove(`menu/items/${id}`),

	tables: () => get<FloorTable[]>('tables'),
	cleanTable: (id: string) => post(`tables/${id}/clean`),

	openCounterOrders: () => get<OrderSummary[]>('orders?status=open&type=counter'),
	order: (id: string) => get<Order>(`orders/${id}`),
	createOrder: (input: { type: 'counter' } | { type: 'dine_in'; tableId: string; partySize: number }) =>
		post<Order>('orders', input),
	addLine: (orderId: string, line: AddLineRequest) => post<Order>(`orders/${orderId}/lines`, line),
	updateLine: (orderId: string, lineId: string, changes: UpdateLineRequest) =>
		patch<Order>(`orders/${orderId}/lines/${lineId}`, changes),
	removeLine: (orderId: string, lineId: string) =>
		remove<Order>(`orders/${orderId}/lines/${lineId}`),
	voidLine: (orderId: string, lineId: string, approval: ManagerApproval) =>
		post<Order>(`orders/${orderId}/lines/${lineId}/void`, approval),
	compLine: (orderId: string, lineId: string, comped: boolean, approval: ManagerApproval) =>
		post<Order>(`orders/${orderId}/lines/${lineId}/comp`, { ...approval, comped }),
	fire: (orderId: string) => post<Order>(`orders/${orderId}/fire`),
	discount: (orderId: string, discount: Discount | null, approval: ManagerApproval) =>
		post<Order>(`orders/${orderId}/discount`, { ...approval, discount }),
	split: (orderId: string, split: Split) => post<Order>(`orders/${orderId}/split`, { split }),
	transfer: (orderId: string, tableId: string) =>
		post<Order>(`orders/${orderId}/transfer`, { tableId }),
	dropCheck: (orderId: string) => post<Order>(`orders/${orderId}/drop-check`),
	closeOrder: (orderId: string) => post(`orders/${orderId}/close`),
	pay: (orderId: string, payment: PaymentRequest) =>
		post<PaymentResult>(`orders/${orderId}/payments`, payment),

	bump: (ticketId: string) => post<KitchenTicket>(`kds/tickets/${ticketId}/bump`),
	recall: (ticketId?: string) =>
		post<KitchenTicket>(ticketId ? `kds/tickets/${ticketId}/recall` : 'kds/recall'),

	shifts: () => get<ShiftOverview>('shifts'),
	openShift: (openingFloatCents: number) => post<ShiftOverview>('shifts', { openingFloatCents }),
	closeShift: (countedBy: string, drawer: DrawerCount) =>
		post<Shift>('shifts/close', { countedBy, drawer }),
	resetPeriod: () => post('period/reset'),

	scenarios: () => get<Scenario[]>('scenarios'),
	activeRun: () => get<ScenarioRun | null>('scenarios/runs'),
	startScenario: (scenarioId: string) => post<ScenarioRun>('scenarios/runs', { scenarioId }),
	abandonRun: (runId: string) => remove(`scenarios/runs/${runId}`),
	submitRun: (runId: string) => post<ScenarioRun>(`scenarios/runs/${runId}/submit`),
	gradebook: () => get<{ runs: ScenarioRun[] }>('gradebook')
};
