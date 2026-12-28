<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import type { Scenario } from '#lib/contracts/index.js';
	import { Button } from '#lib/ui/index.js';

	let {
		scenario,
		busy,
		onsubmit,
		onquit
	}: { scenario: Scenario; busy: boolean; onsubmit: () => void; onquit: () => void } = $props();

	let open = $state(true);
</script>

<section aria-label="Scenario in progress" class="shrink-0 border-b border-brand-border bg-brand-soft px-3 py-1.5 sm:px-4">
	<div class="flex items-center gap-2">
		<button
			type="button"
			aria-expanded={open}
			onclick={() => (open = !open)}
			class="flex min-h-12 min-w-0 flex-1 items-center gap-2 text-left font-semibold text-brand"
		>
			<ChevronDown class={['size-5 shrink-0 transition duration-200 ease-glide', !open && '-rotate-90']} aria-hidden="true" />
			<span class="truncate">{scenario.title}</span>
		</button>
		<Button variant="ghost" size="sm" class="min-h-12" disabled={busy} onclick={onquit}>Quit</Button>
		<Button variant="primary" size="sm" class="min-h-12" disabled={busy} onclick={onsubmit}>Submit for grading</Button>
	</div>
	{#if open}
		<ol class="grid list-inside list-decimal gap-x-8 pt-0.5 pb-2 pl-7 text-sm leading-relaxed md:grid-cols-2">
			{#each scenario.steps as step (step)}<li>{step}</li>{/each}
		</ol>
	{/if}
</section>
