<script lang="ts">
	import type { OrderLine } from '#lib/contracts/index.js';
	import { Button, Modal } from '#lib/ui/index.js';
	import { money, seatLabel } from '../shared/format.js';

	let {
		line,
		partySize,
		busy,
		onclose,
		onmove,
		oncomp,
		onvoid
	}: {
		line: OrderLine;
		partySize: number;
		busy: boolean;
		onclose: () => void;
		onmove: (seat: number) => void;
		oncomp: () => void;
		onvoid: () => void;
	} = $props();
</script>

<Modal
	open
	{onclose}
	title={line.name}
	description={`${money(line.unitPriceCents * line.qty)}. Already sent to the kitchen.`}
	size="sm"
>
	{#if partySize > 0}
		<h3 class="mb-2 font-semibold">Move to seat</h3>
		<div class="mb-6 grid grid-cols-3 gap-2">
			{#each Array.from({ length: partySize + 1 }, (_, i) => (i + 1) % (partySize + 1)) as seat (seat)}
				<Button disabled={busy || seat === line.seat} onclick={() => onmove(seat)}>{seatLabel(seat)}</Button>
			{/each}
		</div>
	{/if}
	<h3 class="mb-2 font-semibold">Manager actions</h3>
	<div class="grid grid-cols-2 gap-2">
		<Button disabled={busy} onclick={oncomp}>{line.comped ? 'Remove comp' : 'Comp item'}</Button>
		<Button variant="danger" disabled={busy} onclick={onvoid}>Void item</Button>
	</div>
	<p class="mt-3 text-sm text-muted">
		Comp when the guest got the food but should not pay. Void when it was rung in by mistake.
	</p>
</Modal>
