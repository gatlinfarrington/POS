<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Printer from '@lucide/svelte/icons/printer';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { KitchenTicket } from '#lib/contracts/index.js';
	import { formatElapsed, ticketUrgency } from '#lib/domain/order.js';
	import { Button } from '#lib/ui/index.js';
	import { allergenLabel, seatLabel } from '../shared/format.js';

	let {
		ticket,
		elapsedSeconds,
		onbump,
		onprint
	}: {
		ticket: KitchenTicket;
		elapsedSeconds: number;
		onbump: () => void;
		onprint: () => void;
	} = $props();

	const urgency = $derived(ticketUrgency(elapsedSeconds));
	const allergies = $derived([
		...new Set(ticket.lines.filter((line) => !line.voided).flatMap((line) => line.allergies))
	]);
	const header = {
		normal: 'bg-ink',
		warning: 'bg-warning',
		overdue: 'bg-danger'
	};
	const border = {
		normal: 'border-ink',
		warning: 'border-warning',
		overdue: 'border-danger'
	};
	const title = $derived(ticket.tableNumber ? `Table ${ticket.tableNumber}` : `Counter #${ticket.orderNumber}`);
</script>

<article
	aria-label={title}
	class={['flex animate-pop-in flex-col overflow-hidden rounded-2xl border-2 bg-surface shadow-soft', border[urgency]]}
>
	<header class={['flex items-start justify-between gap-3 px-4 py-3 text-on-brand transition-colors duration-300', header[urgency]]}>
		<div class="min-w-0">
			<h2 class="text-xl leading-tight font-bold">{title}</h2>
			<p class="truncate text-sm">
				#{ticket.orderNumber}{ticket.round > 1 ? `, round ${ticket.round}` : ''}, {ticket.serverName}
			</p>
		</div>
		<div class="text-right">
			<p class="text-2xl leading-tight font-bold tabular-nums">{formatElapsed(elapsedSeconds)}</p>
			{#if urgency !== 'normal'}
				<p class="text-sm font-semibold">{urgency === 'overdue' ? 'Overdue' : 'Running long'}</p>
			{/if}
		</div>
	</header>
	{#if allergies.length}
		<p class="flex items-center gap-2 border-b-2 border-surface bg-danger px-4 py-2.5 text-lg leading-tight font-bold text-on-brand uppercase">
			<TriangleAlert class="size-5 shrink-0" aria-hidden="true" />
			Allergy: {allergies.map((allergen) => allergenLabel[allergen]).join(', ')}
		</p>
	{/if}
	<ul class="flex-1 divide-y divide-border px-4">
		{#each ticket.lines as line (line.id)}
			<li class="py-3">
				<p class={['flex gap-2 text-lg leading-snug font-bold', line.voided && 'text-muted line-through']}>
					<span class="tabular-nums">{line.qty}</span>
					<span class="flex-1">{line.name}</span>
					{#if ticket.type === 'dine_in'}
						<span class="pt-0.5 text-sm font-medium whitespace-nowrap text-muted">{seatLabel(line.seat)}</span>
					{/if}
				</p>
				{#if line.voided}
					<p class="pl-5 font-bold text-danger">VOID, do not make</p>
				{:else}
					{#each line.modifiers as modifier (modifier)}
						<p class="pl-5 text-base leading-snug">{modifier}</p>
					{/each}
					{#if line.allergies.length}
						<p class="pl-5 text-base font-bold text-danger uppercase">
							No {line.allergies.map((allergen) => allergenLabel[allergen]).join(', ')}
						</p>
					{/if}
					{#if line.note}<p class="pl-5 text-base italic">{line.note}</p>{/if}
				{/if}
			</li>
		{/each}
	</ul>
	<footer class="flex gap-2 p-3">
		<Button size="lg" onclick={onprint} aria-label={`Print ticket for ${title}`} class="px-4">
			<Printer class="size-5" />
		</Button>
		<Button variant="primary" size="lg" onclick={onbump} class="flex-1">
			<Check class="size-5" />Bump / Ready
		</Button>
	</footer>
</article>
