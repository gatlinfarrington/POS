import type { RealtimeEvent } from '../../contracts/index.js';

type Listener = (event: RealtimeEvent) => void;

// Kept on globalThis so open streams survive a dev-server module reload.
const holder = globalThis as typeof globalThis & { __posChannels?: Map<string, Set<Listener>> };
const channels = (holder.__posChannels ??= new Map());

/** Listens to one classroom's events. Returns the unsubscribe function. */
export function subscribe(classroomId: string, listener: Listener): () => void {
	const listeners = channels.get(classroomId) ?? new Set<Listener>();
	channels.set(classroomId, listeners);
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
		if (listeners.size === 0) channels.delete(classroomId);
	};
}

/**
 * In-memory, so it reaches every client of a single server process. Running more than one process
 * needs a shared broker behind these same two functions.
 */
export function publish(classroomId: string, ...events: RealtimeEvent[]): void {
	for (const listener of [...(channels.get(classroomId) ?? [])]) {
		for (const event of events) listener(event);
	}
}
