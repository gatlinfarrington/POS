/** Formats with a fixed time zone, so the server and every device print the same time. */
export function formatDateTime(iso: string, timeZone: string): string {
	return new Intl.DateTimeFormat('en-US', {
		timeZone,
		month: 'short',
		day: 'numeric',
		year: 'numeric',
		hour: 'numeric',
		minute: '2-digit'
	}).format(new Date(iso));
}

export function formatTime(iso: string, timeZone: string): string {
	return new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).format(
		new Date(iso)
	);
}
