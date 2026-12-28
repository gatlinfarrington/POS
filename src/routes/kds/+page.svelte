<script lang="ts">
	import History from '@lucide/svelte/icons/history';
	import MonitorSmartphone from '@lucide/svelte/icons/monitor-smartphone';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import { onMount } from 'svelte';
	import { RealtimeFeed } from '#lib/client/realtime.svelte.js';
	import { brand } from '#lib/config/brand.js';
	import { KdsState } from '#lib/features/kds/kds.svelte.js';
	import TicketCard from '#lib/features/kds/TicketCard.svelte';
	import { printer } from '#lib/features/print/printer.svelte.js';
	import { clock } from '#lib/features/shared/format.js';
	import OperationalBar from '#lib/features/shared/OperationalBar.svelte';
	import { Button, Modal } from '#lib/ui/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The event stream keeps the queue current after the first load.
	// svelte-ignore state_referenced_locally
	const kds = new KdsState(data.snapshot);
	const feed = new RealtimeFeed();
	let showCompleted = $state(false);

	onMount(() => {
		const disconnect = feed.connect(kds.onEvent);
		const timer = setInterval(kds.tick, 1000);
		return () => {
			clearInterval(timer);
			disconnect();
		};
	});
</script>

<svelte:head><title>Kitchen display | {brand.name}</title></svelte:head>

<div class="flex h-dvh flex-col overflow-hidden">
	<OperationalBar classroomName={data.classroom.name} status={feed.status}>
		<p class="hidden rounded-full bg-field px-3 py-1.5 text-sm font-semibold whitespace-nowrap tabular-nums sm:block" aria-live="polite">
			{kds.active.length} {kds.active.length === 1 ? 'ticket' : 'tickets'} open
		</p>
		<div class="ml-auto flex items-center gap-2">
			<Button disabled={kds.completed.length === 0} onclick={() => kds.recall()} class="px-4 whitespace-nowrap">
				<Undo2 class="size-5" />Recall Last
			</Button>
			<Button onclick={() => (showCompleted = true)} aria-label="Completed tickets" class="px-4">
				<History class="size-5" /><span class="hidden sm:inline">Completed</span>
			</Button>
			<Button variant="ghost" href="/pos" class="hidden px-3 md:inline-flex">
				<MonitorSmartphone class="size-5" />Register
			</Button>
		</div>
	</OperationalBar>

	<main class="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
		<h1 class="sr-only">Kitchen display</h1>
		{#if kds.active.length === 0}
			<div class="flex h-full flex-col items-center justify-center gap-2 text-center">
				<p class="text-2xl font-semibold">All caught up</p>
				<p class="max-w-sm text-muted">
					Tickets appear here the moment a server fires them. Join this class with code
					<strong class="text-ink">{data.classroom.code}</strong> to use another device as the register.
				</p>
			</div>
		{:else}
			<div class="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] items-start gap-3 sm:gap-4">
				{#each kds.active as ticket (ticket.id)}
					<TicketCard
						{ticket}
						elapsedSeconds={kds.elapsed(ticket)}
						onbump={() => kds.bump(ticket.id)}
						onprint={() => printer.print({ kind: 'ticket', ticket })}
					/>
				{/each}
			</div>
		{/if}
	</main>
</div>

<Modal
	open={showCompleted}
	onclose={() => (showCompleted = false)}
	title="Completed tickets"
	placement="right"
>
	<ul class="divide-y divide-border-subtle">
		{#each kds.completed as ticket (ticket.id)}
			<li class="flex items-center justify-between gap-3 py-3">
				<div class="min-w-0">
					<p class="font-semibold">
						{ticket.tableNumber ? `Table ${ticket.tableNumber}` : `Counter #${ticket.orderNumber}`}
						<span class="font-normal text-muted">{ticket.readyAt ? clock(ticket.readyAt) : ''}</span>
					</p>
					<p class="truncate text-sm text-muted">
						{ticket.lines.map((line) => `${line.qty} ${line.name}`).join(', ')}
					</p>
				</div>
				<Button size="sm" class="min-h-12" onclick={() => kds.recall(ticket.id)}>Recall</Button>
			</li>
		{:else}
			<li class="py-10 text-center text-muted">Nothing has been bumped this period.</li>
		{/each}
	</ul>
</Modal>
