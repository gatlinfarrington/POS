<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Flame from '@lucide/svelte/icons/flame';
	import { calculateTotals } from '#lib/domain/order.js';
	import { checkChange, tenderCash } from '#lib/domain/money.js';
	import { Badge, Button } from '#lib/ui/index.js';
	import { money, percent } from '../shared/format.js';

	const TAX_BPS = 810;
	const MENU = [
		{ name: 'Copper State Burger', priceCents: 1400 },
		{ name: 'Green Chile Mac', priceCents: 1300 },
		{ name: 'Prickly Pear Salad', priceCents: 1100 },
		{ name: 'Iced Tea', priceCents: 300 }
	];
	const BILLS = [2000, 4000, 5000, 6000, 10_000, 20_000, 50_000];

	interface PreviewTable {
		number: number;
		guests: number;
		qty: number[];
		stage: 'open' | 'fired' | 'paid';
		answer: number | null;
	}

	let tables = $state<PreviewTable[]>([
		{ number: 1, guests: 0, qty: [0, 0, 0, 0], stage: 'open', answer: null },
		{ number: 2, guests: 3, qty: [1, 1, 0, 3], stage: 'fired', answer: null },
		{ number: 3, guests: 0, qty: [0, 0, 0, 0], stage: 'open', answer: null },
		{ number: 4, guests: 2, qty: [1, 0, 1, 2], stage: 'open', answer: null },
		{ number: 5, guests: 0, qty: [0, 0, 0, 0], stage: 'open', answer: null },
		{ number: 6, guests: 4, qty: [2, 1, 1, 0], stage: 'fired', answer: null }
	]);
	let selected = $state(4);

	const table = $derived(tables.find((candidate) => candidate.number === selected)!);
	const lines = $derived(
		MENU.flatMap((item, index) => (table.qty[index] ? [{ ...item, qty: table.qty[index]! }] : []))
	);
	const totals = $derived(
		calculateTotals(
			lines.map((line) => ({
				unitPriceCents: line.priceCents,
				qty: line.qty,
				seat: 1,
				status: 'fired',
				comped: false
			})),
			null,
			TAX_BPS
		)
	);
	const tendered = $derived(BILLS.find((bill) => bill > totals.totalCents) ?? totals.totalCents);
	const changeDue = $derived(tenderCash(totals.totalCents, tendered).changeDue);
	/** Two believable mistakes around the right answer: a missed dollar and a missed dime. */
	const choices = $derived([changeDue + 100, changeDue, changeDue + 10].sort((a, b) => a - b));
	const correct = $derived(table.answer !== null && checkChange(changeDue, table.answer).correct);

	function add(index: number) {
		if (table.stage !== 'open' || table.qty[index]! >= 9) return;
		table.qty[index]! += 1;
		table.guests ||= 2;
	}

	function answer(cents: number) {
		table.answer = cents;
		if (cents === changeDue) table.stage = 'paid';
	}

	function clear() {
		Object.assign(table, { guests: 0, qty: [0, 0, 0, 0], stage: 'open', answer: null });
	}

	const status = (candidate: PreviewTable) =>
		candidate.stage === 'paid'
			? 'Paid'
			: candidate.stage === 'fired'
				? 'Fired'
				: candidate.guests
					? 'Seated'
					: 'Open';
	const tone: Record<string, string> = {
		Open: 'border-border bg-surface text-muted',
		Seated: 'border-brand-border bg-brand-soft text-brand',
		Fired: 'border-warning-border bg-warning-soft text-warning',
		Paid: 'border-border bg-field text-muted'
	};
</script>

<section
	aria-label="Try a sample check"
	class="overflow-hidden rounded-3xl border border-border bg-surface shadow-lifted sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
>
	<div class="border-b border-border bg-paper p-4 sm:border-r sm:border-b-0 sm:p-5">
		<h2 class="text-sm font-semibold">Dining room</h2>
		<div class="mt-3 grid grid-cols-3 gap-2">
			{#each tables as candidate (candidate.number)}
				<button
					type="button"
					aria-pressed={candidate.number === selected}
					onclick={() => (selected = candidate.number)}
					class={[
						'min-h-16 rounded-2xl border px-2 py-2 text-left transition duration-200 ease-glide active:scale-[0.97]',
						tone[status(candidate)],
						candidate.number === selected && 'ring-2 ring-ink'
					]}
				>
					<span class="block text-lg leading-tight font-semibold tabular-nums">{candidate.number}</span>
					<span class="block text-xs font-medium">{status(candidate)}</span>
				</button>
			{/each}
		</div>
		<h2 class="mt-5 text-sm font-semibold">Menu</h2>
		<div class="mt-3 grid grid-cols-2 gap-2">
			{#each MENU as item, index (item.name)}
				<button
					type="button"
					disabled={table.stage !== 'open'}
					onclick={() => add(index)}
					class="flex min-h-20 flex-col justify-between rounded-2xl border border-border bg-surface p-3 text-left text-sm transition duration-200 ease-glide enabled:hover:border-line enabled:active:scale-[0.97] disabled:opacity-50"
				>
					<span class="leading-tight font-medium">{item.name}</span>
					<span class="text-muted tabular-nums">{money(item.priceCents)}</span>
				</button>
			{/each}
		</div>
	</div>

	<div class="flex min-h-[27rem] flex-col p-4 sm:p-5">
		<div class="flex items-center justify-between">
			<h2 class="text-lg font-semibold">Table {table.number}</h2>
			<span class="text-sm text-muted tabular-nums">
				{table.guests ? `${table.guests} guests` : 'Empty'}
			</span>
		</div>
		<ul class="mt-3 flex-1 space-y-2">
			{#each lines as line (line.name)}
				<li class="flex justify-between gap-3 tabular-nums">
					<span>{line.qty} {line.name}</span>
					<span>{money(line.qty * line.priceCents)}</span>
				</li>
			{:else}
				<li class="pt-10 text-center text-muted">Tap a menu item to start this check.</li>
			{/each}
		</ul>
		{#if lines.length}
			<dl class="mt-4 border-t border-border-subtle pt-3 text-sm tabular-nums">
				<div class="flex justify-between text-muted">
					<dt>Tax ({percent(TAX_BPS)})</dt><dd>{money(totals.taxCents)}</dd>
				</div>
				<div class="mt-1 flex justify-between text-lg font-semibold">
					<dt>Total</dt><dd>{money(totals.totalCents)}</dd>
				</div>
			</dl>
		{/if}
		<div class="mt-4" aria-live="polite">
			{#if table.stage === 'open'}
				<Button variant="primary" size="lg" block disabled={!lines.length} onclick={() => (table.stage = 'fired')}>
					<Flame class="size-5" />Fire to Kitchen
				</Button>
			{:else if table.stage === 'fired'}
				<p class="font-medium tabular-nums">The guest hands you {money(tendered)}. What is the change?</p>
				<div class="mt-3 grid grid-cols-3 gap-2">
					{#each choices as choice (choice)}
						<Button
							class={['px-2 tabular-nums', table.answer === choice && 'border-danger text-danger'].filter(Boolean).join(' ')}
							onclick={() => answer(choice)}
						>
							{money(choice)}
						</Button>
					{/each}
				</div>
				<p class="mt-2 min-h-5 text-sm text-danger">
					{#if table.answer !== null && !correct}Not quite. Count up from {money(totals.totalCents)}.{/if}
				</p>
			{:else}
				<div class="flex items-center justify-between gap-3">
					<Badge tone="brand"><Check class="size-4" />{money(changeDue)} is right</Badge>
					<Button onclick={clear}>Clear table</Button>
				</div>
			{/if}
		</div>
	</div>
</section>
