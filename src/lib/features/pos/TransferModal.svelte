<script lang="ts">
	import type { FloorTable } from '#lib/contracts/index.js';
	import { Modal } from '#lib/ui/index.js';

	let {
		tables,
		partySize,
		busy,
		onclose,
		ontransfer
	}: {
		tables: FloorTable[];
		partySize: number;
		busy: boolean;
		onclose: () => void;
		ontransfer: (tableId: string) => void;
	} = $props();

	const free = $derived(tables.filter((table) => table.status === 'available'));
</script>

<Modal open {onclose} title="Transfer to another table" description="The check and its kitchen tickets move together.">
	<div class="grid grid-cols-3 gap-2 sm:grid-cols-4">
		{#each free as table (table.id)}
			<button
				type="button"
				disabled={busy}
				onclick={() => ontransfer(table.id)}
				class="flex min-h-16 flex-col items-center justify-center rounded-2xl border border-border transition duration-150 ease-glide hover:border-brand hover:bg-brand-soft active:scale-[0.97]"
			>
				<span class="font-semibold">Table {table.number}</span>
				<span class={['text-sm', table.seats < partySize ? 'text-warning' : 'text-muted']}>
					Seats {table.seats}
				</span>
			</button>
		{:else}
			<p class="col-span-full py-6 text-center text-muted">Every other table is in use.</p>
		{/each}
	</div>
</Modal>
