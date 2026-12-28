import { tick } from 'svelte';
import type { Classroom, KitchenTicket, Order, Scenario, ScenarioRun, Shift, Student } from '#lib/contracts/index.js';

export type PrintJob =
	| { kind: 'receipt'; order: Order; classroom: Classroom; checkKey?: string }
	| { kind: 'ticket'; ticket: KitchenTicket }
	| { kind: 'z-report'; shift: Shift; classroom: Classroom }
	| { kind: 'rubric'; run: ScenarioRun; classroom: Classroom }
	| {
			kind: 'mastery';
			runs: ScenarioRun[];
			scenarios: Scenario[];
			students: Student[];
			classroom: Classroom;
	  };

const PX_PER_MM = 96 / 25.4;
const MARGIN_MM = 4;
const letterJobs: PrintJob['kind'][] = ['rubric', 'mastery'];

class Printer {
	job = $state<PrintJob | null>(null);
	sheet: HTMLElement | null = null;

	get paper(): 'thermal' | 'letter' {
		return this.job && letterJobs.includes(this.job.kind) ? 'letter' : 'thermal';
	}

	async print(job: PrintJob): Promise<void> {
		this.job = job;
		await tick();
		await document.fonts.ready;

		const page = document.createElement('style');
		page.textContent = this.#pageRule();
		document.head.append(page);
		document.documentElement.dataset.printing = '';
		window.addEventListener(
			'afterprint',
			() => {
				page.remove();
				delete document.documentElement.dataset.printing;
			},
			{ once: true }
		);
		window.print();
	}

	/**
	 * CSS only allows `auto` for a whole page size, so browsers ignore `80mm auto` and fall back to
	 * the printer's default sheet. Measuring the receipt gives a roll printer the exact length.
	 */
	#pageRule(): string {
		if (this.paper === 'letter' || !this.sheet) return '@page { size: letter; margin: 14mm; }';
		this.sheet.style.cssText = 'display:block;position:absolute;left:-9999px;top:0';
		const contentMm = this.sheet.getBoundingClientRect().height / PX_PER_MM;
		this.sheet.style.cssText = '';
		const height = Math.ceil(contentMm + MARGIN_MM * 2 + 2);
		return `@page { size: 80mm ${height}mm; margin: ${MARGIN_MM}mm; }`;
	}
}

export const printer = new Printer();
