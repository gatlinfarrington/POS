import type { RealtimeEvent } from '#lib/contracts/index.js';
import { subscribe } from '#lib/server/realtime/bus.js';
import { kdsService } from '#lib/server/services/kdsService.js';
import type { RequestHandler } from './$types';

const HEARTBEAT_MS = 15_000;
const RETRY_MS = 2_000;

/**
 * Server-Sent Events for one classroom. Every connection starts with a full snapshot, so a screen
 * that dropped off the Wi-Fi is correct again as soon as it reconnects.
 */
export const GET: RequestHandler = async ({ locals, request }) => {
	const { classroomId } = locals;
	const encoder = new TextEncoder();
	let stop = () => {};

	const stream = new ReadableStream<Uint8Array>({
		async start(controller) {
			let closed = false;
			const write = (chunk: string) => {
				if (closed) return;
				try {
					controller.enqueue(encoder.encode(chunk));
				} catch {
					stop();
				}
			};
			const send = (event: RealtimeEvent) => write(`data: ${JSON.stringify(event)}\n\n`);

			// Subscribed before the snapshot is read, so nothing fired in between is missed.
			const early: RealtimeEvent[] = [];
			let ready = false;
			const unsubscribe = subscribe(classroomId, (event) =>
				ready ? send(event) : early.push(event)
			);
			const heartbeat = setInterval(() => write(': keep-alive\n\n'), HEARTBEAT_MS);
			stop = () => {
				if (closed) return;
				closed = true;
				clearInterval(heartbeat);
				unsubscribe();
				try {
					controller.close();
				} catch {
					// The client already went away.
				}
			};
			request.signal.addEventListener('abort', stop);

			write(`retry: ${RETRY_MS}\n\n`);
			send({ type: 'snapshot', snapshot: await kdsService.snapshot(classroomId) });
			ready = true;
			early.forEach(send);
		},
		cancel: () => stop()
	});

	return new Response(stream, {
		headers: {
			'content-type': 'text/event-stream',
			'cache-control': 'no-cache, no-transform',
			'x-accel-buffering': 'no'
		}
	});
};
