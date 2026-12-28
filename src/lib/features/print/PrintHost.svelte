<script lang="ts">
	import KitchenChit from './KitchenChit.svelte';
	import MasterySheet from './MasterySheet.svelte';
	import { printer } from './printer.svelte.js';
	import Receipt from './Receipt.svelte';
	import Rubric from './Rubric.svelte';
	import ZReport from './ZReport.svelte';

	/** Printing hides every other child of <body>, so the sheet has to be one itself. */
	function moveToBody(node: HTMLElement) {
		document.body.append(node);
		printer.sheet = node;
		return () => {
			printer.sheet = null;
			node.remove();
		};
	}
</script>

<div class="print-sheet" aria-hidden="true" {@attach moveToBody}>
	{#if printer.job}
		{const job = $derived(printer.job)}
		<div class={['sheet', printer.paper]}>
			{#if job.kind === 'receipt'}
				<Receipt {...job} />
			{:else if job.kind === 'ticket'}
				<KitchenChit ticket={job.ticket} />
			{:else if job.kind === 'z-report'}
				<ZReport {...job} />
			{:else if job.kind === 'rubric'}
				<Rubric {...job} />
			{:else}
				<MasterySheet {...job} />
			{/if}
		</div>
	{/if}
</div>

<style>
	/* Thermal heads print pure black only, so the sheets avoid grays and thin strokes. */
	.sheet {
		color: black;
		background: white;
		font-variant-numeric: tabular-nums;
	}
	.thermal {
		width: 72mm;
		font-size: 12px;
		line-height: 1.35;
		font-weight: 500;
	}
	.letter {
		width: 100%;
		font-size: 12px;
		line-height: 1.45;
	}
	.letter :global(p) {
		margin: 4px 0;
	}
	.letter :global(table) {
		margin: 16px 0 28px;
	}
	.sheet :global(.rule) {
		border: 0;
		border-top: 1px dashed black;
		margin: 6px 0;
	}
	.sheet :global(.row) {
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}
	.sheet :global(.row > :last-child) {
		text-align: right;
		white-space: nowrap;
	}
	.sheet :global(.center) {
		text-align: center;
	}
	.sheet :global(.strong) {
		font-weight: 800;
	}
	.sheet :global(.big) {
		font-size: 18px;
		font-weight: 800;
		line-height: 1.2;
	}
	.sheet :global(.indent) {
		padding-left: 14px;
	}
	.sheet :global(.boxed) {
		border: 2px solid black;
		padding: 3px 6px;
		margin: 4px 0;
		font-weight: 800;
		text-transform: uppercase;
	}
	.sheet :global(table) {
		width: 100%;
		border-collapse: collapse;
	}
	.sheet :global(th),
	.sheet :global(td) {
		border: 1px solid black;
		padding: 5px 7px;
		text-align: left;
		vertical-align: top;
	}
	.sheet :global(tr) {
		break-inside: avoid;
	}
</style>
