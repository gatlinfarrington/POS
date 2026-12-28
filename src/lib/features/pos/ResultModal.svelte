<script lang="ts">
	import type { ScenarioRun } from '#lib/contracts/index.js';
	import { Button, Modal } from '#lib/ui/index.js';
	import CriteriaList from '../shared/CriteriaList.svelte';

	let {
		run,
		busy,
		onclose,
		onretry
	}: { run: ScenarioRun; busy: boolean; onclose: () => void; onretry: () => void } = $props();

	const result = $derived(run.result!);
	const missedRequired = $derived(result.criteria.find((c) => c.critical && !c.passed));
</script>

<Modal open {onclose} title={run.scenarioTitle}>
	<div class={['mb-5 rounded-2xl p-5 text-center', result.passed ? 'bg-brand-soft text-brand' : 'bg-warning-soft text-warning']}>
		<p class="text-5xl font-semibold tabular-nums">{result.score}%</p>
		<p class="mt-1 font-semibold">{result.passed ? 'Passed' : 'Not yet'}</p>
		{#if missedRequired}
			<p class="mt-1 text-sm">A missed allergy cannot pass, whatever the score.</p>
		{/if}
	</div>
	<CriteriaList {result} />
	{#snippet footer()}
		<Button disabled={busy} onclick={onretry}>Try again</Button>
		<Button variant="primary" onclick={onclose}>Done</Button>
	{/snippet}
</Modal>
