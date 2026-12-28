<script lang="ts">
	import type { Order } from '#lib/contracts/index.js';
	import { buildChecks, type Split } from '#lib/domain/order.js';
	import { Button, Modal } from '#lib/ui/index.js';
	import { money } from '../shared/format.js';

	let {
		order,
		busy,
		onclose,
		onsave
	}: { order: Order; busy: boolean; onclose: () => void; onsave: (split: Split) => void } = $props();

	// svelte-ignore state_referenced_locally
	let split: Split = $state.raw(order.split);
	const preview = $derived(buildChecks(order.lines, order.totals, split, []));
	const waysOptions = [2, 3, 4, 5, 6, 8];

	const option = (active: boolean) => [
		'min-h-12 rounded-xl border px-4 font-semibold transition duration-150 ease-glide active:scale-[0.98]',
		active ? 'border-brand bg-brand-soft text-brand ring-1 ring-brand' : 'border-border hover:border-line'
	];
</script>

<Modal open {onclose} title="Split the check">
	<div class={['grid gap-2', order.type === 'dine_in' ? 'grid-cols-2' : '']}>
		<button
			type="button"
			aria-pressed={split.mode === 'none'}
			onclick={() => (split = { mode: 'none' })}
			class={option(split.mode === 'none')}
		>
			One check
		</button>
		{#if order.type === 'dine_in'}
			<button
				type="button"
				aria-pressed={split.mode === 'seat'}
				onclick={() => (split = { mode: 'seat' })}
				class={option(split.mode === 'seat')}
			>
				By seat
			</button>
		{/if}
	</div>
	<h3 class="mt-5 mb-2 font-semibold">Evenly</h3>
	<div class="grid grid-cols-3 gap-2 sm:grid-cols-6">
		{#each waysOptions as ways (ways)}
			{const active = $derived(split.mode === 'even' && split.ways === ways)}
			<button
				type="button"
				aria-pressed={active}
				onclick={() => (split = { mode: 'even', ways })}
				class={option(active)}
			>
				{ways} ways
			</button>
		{/each}
	</div>
	<ul class="mt-5 divide-y divide-border-subtle rounded-2xl border border-border bg-paper px-4">
		{#each preview as check (check.key)}
			<li class="flex justify-between py-2.5">
				<span>{check.label}</span>
				<span class="font-semibold tabular-nums">{money(check.totalCents)}</span>
			</li>
		{/each}
	</ul>
	{#snippet footer()}
		<Button onclick={onclose}>Cancel</Button>
		<Button variant="primary" loading={busy} onclick={() => onsave(split)}>Save split</Button>
	{/snippet}
</Modal>
