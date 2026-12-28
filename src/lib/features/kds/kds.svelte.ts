import type { KdsSnapshot, KitchenTicket, RealtimeEvent } from '#lib/contracts/index.js';
import { api } from '#lib/client/api.js';
import { toast } from '#lib/ui/index.js';

const COMPLETED_LIMIT = 30;

/** The kitchen's queue. The stream is the source of truth; button presses just ask the server. */
export class KdsState {
	active: KitchenTicket[] = $state.raw([]);
	completed: KitchenTicket[] = $state.raw([]);
	/** Current time by the server's clock, so timers agree on every device. */
	now = $state(0);
	#offset = 0;
	#busy = new Set<string>();

	constructor(snapshot: KdsSnapshot) {
		this.#load(snapshot);
	}

	tick = () => (this.now = Date.now() + this.#offset);

	elapsed = (ticket: KitchenTicket) => (this.now - Date.parse(ticket.firedAt)) / 1000;

	#load(snapshot: KdsSnapshot) {
		this.#offset = Date.parse(snapshot.serverTime) - Date.now();
		this.active = snapshot.active;
		this.completed = snapshot.completed;
		this.tick();
	}

	onEvent = (event: RealtimeEvent) => {
		if (event.type === 'snapshot') this.#load(event.snapshot);
		else if (event.type === 'ticket') this.#upsert(event.ticket);
		else if (event.type === 'reset') {
			this.active = [];
			this.completed = [];
		}
	};

	#upsert(ticket: KitchenTicket) {
		const others = (list: KitchenTicket[]) => list.filter((candidate) => candidate.id !== ticket.id);
		this.active = others(this.active);
		this.completed = others(this.completed);
		if (ticket.status === 'active') {
			this.active = [...this.active, ticket].sort((a, b) => a.firedAt.localeCompare(b.firedAt));
		} else {
			this.completed = [ticket, ...this.completed]
				.sort((a, b) => (b.readyAt ?? '').localeCompare(a.readyAt ?? ''))
				.slice(0, COMPLETED_LIMIT);
		}
	}

	async #ask(key: string, request: () => Promise<KitchenTicket>) {
		if (this.#busy.has(key)) return;
		this.#busy.add(key);
		try {
			this.#upsert(await request());
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Something went wrong. Try again.');
		} finally {
			this.#busy.delete(key);
		}
	}

	bump = (id: string) => this.#ask(id, () => api.bump(id));
	recall = (id?: string) => this.#ask(id ?? 'last', () => api.recall(id));
}
