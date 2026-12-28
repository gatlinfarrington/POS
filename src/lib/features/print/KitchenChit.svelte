<script lang="ts">
	import type { KitchenTicket } from '#lib/contracts/index.js';
	import { allergenLabel, clock, seatLabel } from '../shared/format.js';

	let { ticket }: { ticket: KitchenTicket } = $props();
</script>

<div class="big center">
	{ticket.tableNumber ? `TABLE ${ticket.tableNumber}` : `COUNTER #${ticket.orderNumber}`}
</div>
<div class="row">
	<span>Order #{ticket.orderNumber}{ticket.round > 1 ? `, round ${ticket.round}` : ''}</span>
	<span>{clock(ticket.firedAt)}</span>
</div>
<div>Server: {ticket.serverName}</div>
<hr class="rule" />
{#each ticket.lines as line (line.id)}
	<div class="big">{line.voided ? 'VOID ' : ''}{line.qty} {line.name}</div>
	{#if ticket.type === 'dine_in'}<div class="indent">{seatLabel(line.seat)}</div>{/if}
	{#each line.modifiers as modifier (modifier)}
		<div class="indent strong">{modifier}</div>
	{/each}
	{#if line.allergies.length}
		<div class="boxed">
			Allergy: {line.allergies.map((allergen) => allergenLabel[allergen]).join(', ')}
		</div>
	{/if}
	{#if line.note}<div class="indent">Note: {line.note}</div>{/if}
	<hr class="rule" />
{/each}
<div class="center">Training ticket</div>
