<script lang="ts">
	import { parseDollars, type Discount } from '#lib/domain/money.js';
	import { Button, Input, Modal, SegmentedControl } from '#lib/ui/index.js';

	let {
		current,
		onclose,
		onchoose
	}: {
		current: Discount | null;
		onclose: () => void;
		onchoose: (discount: Discount | null, reason?: string) => void;
	} = $props();

	const presets = [
		{ label: 'Staff', bps: 1500 },
		{ label: 'Student', bps: 1000 },
		{ label: 'Senior', bps: 2000 },
		{ label: 'Half off', bps: 5000 }
	];
	let kind = $state('percent');
	let amount = $state('');
	const custom = $derived.by((): Discount | null => {
		const value = parseDollars(amount);
		if (!value) return null;
		if (kind === 'percent') return value <= 10_000 ? { kind: 'percent', value } : null;
		return { kind: 'amount', value };
	});
</script>

<Modal open {onclose} title="Discount this check" size="sm">
	<div class="grid grid-cols-2 gap-2">
		{#each presets as preset (preset.label)}
			<button
				type="button"
				onclick={() => onchoose({ kind: 'percent', value: preset.bps }, `${preset.label} discount`)}
				class="flex min-h-16 flex-col items-center justify-center rounded-2xl border border-border transition duration-150 ease-glide hover:border-brand hover:bg-brand-soft active:scale-[0.97]"
			>
				<span class="text-lg font-semibold tabular-nums">{preset.bps / 100}%</span>
				<span class="text-sm text-muted">{preset.label}</span>
			</button>
		{/each}
	</div>
	<h3 class="mt-6 mb-2 font-semibold">Custom</h3>
	<div class="grid gap-2">
		<SegmentedControl
			label="Discount type"
			options={[
				{ value: 'percent', label: 'Percent' },
				{ value: 'amount', label: 'Dollars' }
			]}
			value={kind}
			onchange={(next) => (kind = next)}
		/>
		<div class="flex gap-2">
			<Input
				label="Custom discount"
				hideLabel
				inputmode="decimal"
				bind:value={amount}
				class="flex-1"
				{...kind === 'amount' ? { prefix: '$' } : { suffix: '%' }}
			/>
			<Button variant="ink" disabled={!custom} onclick={() => custom && onchoose(custom)}>Apply</Button>
		</div>
	</div>
	{#if current}
		<div class="mt-4">
			<Button block onclick={() => onchoose(null)}>Remove current discount</Button>
		</div>
	{/if}
</Modal>
