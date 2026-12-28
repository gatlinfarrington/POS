<script lang="ts">
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Users from '@lucide/svelte/icons/users';
	import type { FloorTable } from '#lib/contracts/index.js';
	import { TABLE_STATUSES, type TableStatus } from '#lib/domain/order.js';
	import { money, tableStatusLabel } from '../shared/format.js';

	let {
		tables,
		onselect,
		disabled = false
	}: { tables: FloorTable[]; onselect: (table: FloorTable) => void; disabled?: boolean } = $props();

	const tone: Record<TableStatus, string> = {
		available: 'border-border bg-surface',
		seated: 'border-brand-border bg-brand-soft',
		fired: 'border-warning-border bg-warning-soft',
		ready: 'border-brand bg-brand text-on-brand',
		check_dropped: 'border-ink bg-ink text-on-brand',
		dirty: 'border-dashed border-line bg-field text-muted'
	};
	const count = (status: TableStatus) => tables.filter((t) => t.status === status).length;
</script>

<div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 lg:p-6">
	<ul class="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted" aria-label="Table status key">
		{#each TABLE_STATUSES as status (status)}
			<li class="flex items-center gap-2">
				<span class={['size-4 rounded-md border', tone[status]]} aria-hidden="true"></span>
				{tableStatusLabel[status]}
				<span class="tabular-nums">{count(status)}</span>
			</li>
		{/each}
	</ul>
	<div class="grid flex-1 auto-rows-fr grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
		{#each tables as table (table.id)}
			<button
				type="button"
				{disabled}
				onclick={() => onselect(table)}
				class={[
					'flex min-h-32 flex-col justify-between rounded-2xl border p-4 text-left transition duration-200 ease-glide hover:-translate-y-px hover:shadow-soft active:translate-y-0 active:scale-[0.985]',
					tone[table.status]
				]}
			>
				<span class="flex w-full items-start justify-between gap-2">
					<span class="text-lg leading-tight font-semibold">Table {table.number}</span>
					<span class="flex items-center gap-1 text-sm tabular-nums opacity-80">
						<Users class="size-4" aria-hidden="true" />
						{table.order ? `${table.order.partySize}/${table.seats}` : table.seats}
						<span class="sr-only">{table.order ? 'guests seated' : 'seats'}</span>
					</span>
				</span>
				<span class="w-full">
					{#if table.order}
						<span class="flex items-baseline justify-between gap-2 text-sm">
							<span class="truncate opacity-80">{table.order.serverName}</span>
							<span class="font-semibold tabular-nums">{money(table.order.totalCents)}</span>
						</span>
					{/if}
					<span class="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
						{#if table.status === 'dirty'}
							<Sparkles class="size-4" aria-hidden="true" />Tap to clean
						{:else}
							{tableStatusLabel[table.status]}
						{/if}
					</span>
				</span>
			</button>
		{/each}
	</div>
</div>
