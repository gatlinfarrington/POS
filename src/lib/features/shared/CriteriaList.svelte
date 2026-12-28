<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import type { ScenarioRun } from '#lib/contracts/index.js';

	let { result }: { result: NonNullable<ScenarioRun['result']> } = $props();
</script>

<ul class="divide-y divide-border-subtle rounded-2xl border border-border">
	{#each result.criteria as criterion (criterion.key)}
		<li class="flex gap-3 px-4 py-3">
			<span
				class={[
					'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full',
					criterion.passed ? 'bg-brand-soft text-brand' : 'bg-danger-soft text-danger'
				]}
			>
				{#if criterion.passed}<Check class="size-4" />{:else}<X class="size-4" />{/if}
				<span class="sr-only">{criterion.passed ? 'Met' : 'Missed'}</span>
			</span>
			<div class="min-w-0 flex-1">
				<p class="flex justify-between gap-3 font-medium">
					<span>{criterion.label}</span>
					<span class="text-sm whitespace-nowrap text-muted tabular-nums">
						{criterion.passed ? criterion.points : 0}/{criterion.points}
					</span>
				</p>
				{#if !criterion.passed}
					<p class="mt-1 text-sm text-muted">Expected: {criterion.expected}</p>
					<p class="text-sm text-danger">You entered: {criterion.actual}</p>
				{/if}
			</div>
		</li>
	{/each}
</ul>
