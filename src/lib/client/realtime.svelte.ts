import type { RealtimeEvent } from '#lib/contracts/index.js';

const RETRY_MS = 2_000;

/** Listens to the classroom's event stream and keeps trying until it is back. */
export class RealtimeFeed {
	status = $state<'connecting' | 'live' | 'offline'>('connecting');
	#source: EventSource | null = null;
	#retry: ReturnType<typeof setTimeout> | undefined;

	/** Returns a cleanup function, so it can be the return value of an `$effect` or `onMount`. */
	connect(onEvent: (event: RealtimeEvent) => void): () => void {
		const open = () => {
			const source = new EventSource('/api/kds/stream');
			this.#source = source;
			source.onopen = () => (this.status = 'live');
			source.onmessage = (message) => onEvent(JSON.parse(message.data) as RealtimeEvent);
			source.onerror = () => {
				this.status = 'offline';
				// The browser retries dropped connections itself, but gives up on an error response.
				if (source.readyState === EventSource.CLOSED) {
					clearTimeout(this.#retry);
					this.#retry = setTimeout(open, RETRY_MS);
				}
			};
		};
		open();
		return () => {
			clearTimeout(this.#retry);
			this.#source?.close();
		};
	}
}
