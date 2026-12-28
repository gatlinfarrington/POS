<script lang="ts">
	import type { Scenario } from '#lib/contracts/index.js';
	import { Badge, Button, Modal } from '#lib/ui/index.js';

	let {
		scenarios,
		canRun,
		busy,
		onclose,
		onstart
	}: {
		scenarios: Scenario[];
		/** Managers can read scenarios but only students are graded. */
		canRun: boolean;
		busy: boolean;
		onclose: () => void;
		onstart: (id: string) => void;
	} = $props();
</script>

<Modal
	open
	{onclose}
	title="Graded scenarios"
	description={canRun
		? 'Your next order is the one that gets graded.'
		: 'Sign in with a student PIN to run one of these.'}
	size="lg"
>
	<ul class="grid gap-3">
		{#each scenarios as scenario (scenario.id)}
			<li class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl border border-border p-4">
				<div class="min-w-0 flex-1 basis-72">
					<h3 class="font-semibold">{scenario.title}</h3>
					<p class="mt-1 text-sm text-muted">{scenario.brief}</p>
					<div class="mt-2 flex flex-wrap gap-1.5">
						<Badge>{scenario.level}</Badge>
						{#each scenario.standards as standard (standard)}<Badge tone="brand">{standard}</Badge>{/each}
					</div>
				</div>
				{#if scenario.unavailableReason}
					<p class="max-w-48 text-sm text-muted">{scenario.unavailableReason}</p>
				{:else}
					<Button variant="primary" disabled={!canRun || busy} onclick={() => onstart(scenario.id)}>Start</Button>
				{/if}
			</li>
		{/each}
	</ul>
</Modal>
