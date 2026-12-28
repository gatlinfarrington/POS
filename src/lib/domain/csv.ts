/** Quotes every cell, and defuses values a spreadsheet would otherwise run as a formula. */
export function toCsv(rows: readonly (readonly string[])[]): string {
	const cell = (value: string) => {
		const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
		return `"${safe.replace(/"/g, '""')}"`;
	};
	return rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
