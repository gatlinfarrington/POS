import type {
	Classroom,
	FloorTable,
	Menu,
	MenuItem,
	Order,
	OrderSummary,
	PosUser,
	RealtimeEvent,
	Scenario,
	ScenarioRun
} from '#lib/contracts/index.js';
import { api, ApiError } from '#lib/client/api.js';
import { toast } from '#lib/ui/index.js';

export interface PosData {
	classroom: Classroom;
	user: PosUser | null;
	tables: FloorTable[];
	menu: Menu;
	scenarios: Scenario[];
	run: ScenarioRun | null;
	counterOrders: OrderSummary[];
}

export interface LineDraft {
	qty: number;
	seat: number;
	optionIds: string[];
	allergies: Order['lines'][number]['allergies'];
	note: string;
}

/** Everything the terminal shows. The server owns the numbers; this only holds the latest copy. */
export class PosState {
	classroom: Classroom = $state.raw()!;
	user: PosUser | null = $state.raw(null);
	tables: FloorTable[] = $state.raw([]);
	menu: Menu = $state.raw()!;
	scenarios: Scenario[] = $state.raw([]);
	run: ScenarioRun | null = $state.raw(null);
	counterOrders: OrderSummary[] = $state.raw([]);
	order: Order | null = $state.raw(null);
	mode: 'dining' | 'counter' = $state('dining');
	seat = $state(1);
	busy = $state(false);

	/** Bumped by every change made here, so a slower background refresh cannot overwrite it. */
	#version = 0;
	#refreshTimer: ReturnType<typeof setTimeout> | undefined;

	constructor(data: PosData) {
		Object.assign(this, data);
	}

	readonly scenario = $derived(this.scenarios.find((s) => s.id === this.run?.scenarioId) ?? null);
	readonly hasPending = $derived(this.order?.lines.some((l) => l.status === 'pending') ?? false);
	readonly hasPayments = $derived((this.order?.payments.length ?? 0) > 0);
	readonly table = $derived(this.tables.find((t) => t.id === this.order?.tableId) ?? null);

	/** Runs one user action. Shows the server's message when it fails, and reports whether it worked. */
	async act(work: () => Promise<Order | void | unknown>): Promise<boolean> {
		if (this.busy) return false;
		this.busy = true;
		this.#version += 1;
		try {
			await work();
			return true;
		} catch (error) {
			this.#handle(error);
			return false;
		} finally {
			this.busy = false;
			this.#version += 1;
		}
	}

	#handle(error: unknown) {
		if (error instanceof ApiError && error.code === 'signed_out') this.user = null;
		toast.error(error instanceof Error ? error.message : 'Something went wrong. Try again.');
	}

	/** Same as `act`, for requests that answer with the updated order. */
	change = (request: (orderId: string) => Promise<Order>): Promise<boolean> =>
		this.act(async () => {
			if (this.order) this.order = await request(this.order.id);
		});

	/** For manager approvals: the caller shows the error, so a wrong PIN can be retyped in place. */
	approved = async (request: (orderId: string) => Promise<Order>): Promise<void> => {
		if (!this.order) return;
		this.#version += 1;
		this.order = await request(this.order.id);
		this.#version += 1;
	};

	// ------------------------------------------------------------ session
	async signIn(pin: string): Promise<string | null> {
		try {
			this.user = await api.signInToPos(pin);
			this.run = await api.activeRun();
			this.counterOrders = await api.openCounterOrders();
			return null;
		} catch (error) {
			return error instanceof Error ? error.message : 'Could not sign in.';
		}
	}

	signOut = () =>
		this.act(async () => {
			await api.signOutOfPos();
			this.user = null;
			this.order = null;
			this.run = null;
		});

	// ------------------------------------------------------------ opening and leaving orders
	setMode(mode: 'dining' | 'counter') {
		if (mode === this.mode) return;
		this.mode = mode;
		this.order = null;
	}

	openOrder = (id: string) =>
		this.act(async () => {
			this.order = await api.order(id);
			this.mode = this.order.type === 'counter' ? 'counter' : 'dining';
			this.seat = this.order.type === 'counter' ? 0 : 1;
		});

	seatTable = (tableId: string, partySize: number) =>
		this.act(async () => {
			this.order = await api.createOrder({ type: 'dine_in', tableId, partySize });
			this.seat = 1;
		});

	leaveOrder = () => {
		this.order = null;
		void this.refresh();
	};

	/** Adds a line, opening the counter order first when this is the guest's first item. */
	addLine = (item: MenuItem, draft: LineDraft) =>
		this.act(async () => {
			if (!this.order) {
				this.order = await api.createOrder({ type: 'counter' });
				this.seat = 0;
			}
			this.order = await api.addLine(this.order.id, { menuItemId: item.id, ...draft });
		});

	closeEmpty = () =>
		this.act(async () => {
			if (!this.order) return;
			await api.closeOrder(this.order.id);
			this.leaveOrder();
		});

	// ------------------------------------------------------------ scenarios
	startScenario = (scenarioId: string) =>
		this.act(async () => {
			this.run = await api.startScenario(scenarioId);
			this.order = null;
			this.mode = this.scenario?.serviceType === 'counter' ? 'counter' : 'dining';
		});

	quitScenario = () =>
		this.act(async () => {
			if (this.run) await api.abandonRun(this.run.id);
			this.run = null;
			if (this.order) this.order = await api.order(this.order.id);
		});

	// ------------------------------------------------------------ live updates
	onEvent = (event: RealtimeEvent) => {
		if (event.type === 'menu') void this.#reloadMenu();
		else if (event.type === 'settings') void this.#reloadClassroom();
		else if (event.type === 'reset') {
			this.order = null;
			this.run = null;
			toast('Your teacher reset the register for the next period.');
			this.#scheduleRefresh();
		} else {
			if (event.type === 'ticket' && event.change === 'ready') {
				const { tableNumber, orderNumber } = event.ticket;
				toast.success(`${tableNumber ? `Table ${tableNumber}` : `Order #${orderNumber}`} is ready`);
			}
			this.#scheduleRefresh();
		}
	};

	#scheduleRefresh() {
		clearTimeout(this.#refreshTimer);
		this.#refreshTimer = setTimeout(() => void this.refresh(), 120);
	}

	async refresh() {
		const version = this.#version;
		const orderId = this.order?.id;
		try {
			const [tables, counterOrders, order] = await Promise.all([
				api.tables(),
				this.user ? api.openCounterOrders() : [],
				orderId && this.user ? api.order(orderId) : null
			]);
			if (version !== this.#version || this.busy) {
				this.#scheduleRefresh();
				return;
			}
			this.tables = tables;
			this.counterOrders = counterOrders;
			if (order && this.order?.id === order.id) this.order = order;
		} catch (error) {
			if (!(error instanceof ApiError)) return;
			if (error.code === 'signed_out') this.user = null;
			// Another device closed or discarded the order that was open here.
			if (error.status === 404 && this.order?.id === orderId) this.order = null;
		}
	}

	async #reloadMenu() {
		try {
			[this.menu, this.scenarios] = await Promise.all([api.menu(), api.scenarios()]);
		} catch {
			// The next event or reload brings the menu up to date.
		}
	}

	async #reloadClassroom() {
		try {
			this.classroom = await api.classroom();
			this.#scheduleRefresh();
		} catch {
			// The next event or reload brings the settings up to date.
		}
	}
}
