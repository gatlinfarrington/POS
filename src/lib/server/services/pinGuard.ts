import { AppError } from './errors.js';

const WINDOW_MS = 60_000;
const MAX_FAILURES = 30;

const failures = new Map<string, { count: number; resetsAt: number }>();

/**
 * Slows down PIN guessing. The limit is generous because a whole class usually shares one public
 * IP address, and mistyped PINs are normal.
 */
export function assertCanTryPin(key: string, now = Date.now()): void {
	const entry = failures.get(key);
	if (!entry) return;
	if (entry.resetsAt <= now) {
		failures.delete(key);
	} else if (entry.count >= MAX_FAILURES) {
		throw new AppError(429, 'too_many_attempts', 'Too many wrong PINs. Wait a minute and try again.');
	}
}

export function recordPinFailure(key: string, now = Date.now()): void {
	const entry = failures.get(key);
	if (entry && entry.resetsAt > now) entry.count += 1;
	else failures.set(key, { count: 1, resetsAt: now + WINDOW_MS });
}
