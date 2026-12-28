<script lang="ts">
	import type { FloorTable } from '#lib/contracts/index.js';
	import { Modal } from '#lib/ui/index.js';

	let {
		table,
		onclose,
		onseat
	}: { table: FloorTable | null; onclose: () => void; onseat: (partySize: number) => void } = $props();
</script>

<Modal
	open={table !== null}
	{onclose}
	title={`Seat Table ${table?.number ?? ''}`}
	description={`How many guests? This table seats ${table?.seats ?? 0}.`}
	size="sm"
>
	<div class="grid grid-cols-4 gap-2">
		{#each Array.from({ length: 8 }, (_, i) => i + 1) as size (size)}
			<button
				type="button"
				onclick={() => onseat(size)}
				disabled={size > (table?.seats ?? 0)}
				class="min-h-16 rounded-2xl border border-border bg-surface text-xl font-semibold tabular-nums transition duration-150 ease-glide hover:border-brand hover:bg-brand-soft active:scale-[0.96] disabled:opacity-35"
			>
				{size}
			</button>
		{/each}
	</div>
</Modal>
