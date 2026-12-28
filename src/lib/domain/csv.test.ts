import { expect, it } from 'vitest';
import { toCsv } from './csv.js';

it('quotes cells and defuses spreadsheet formulas', () => {
	expect(toCsv([['Maya, R.', 'said "hi"'], ['=SUM(A1)', '95']])).toBe(
		'"Maya, R.","said ""hi"""\r\n"\'=SUM(A1)","95"\r\n'
	);
});
