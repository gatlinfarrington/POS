<script lang="ts">
	import type { Shift } from '#lib/contracts/index.js';
	import { varianceLabel } from '#lib/domain/reconciliation.js';
	import { deduction, money } from '../shared/format.js';

	let { shift }: { shift: Shift } = $props();
	const report = $derived(shift.report!);
</script>

{#snippet row(label: string, value: string, strong = false)}
	<div class={['flex justify-between gap-4 py-1.5', strong && 'font-semibold']}>
		<dt class={strong ? '' : 'text-muted'}>{label}</dt>
		<dd>{value}</dd>
	</div>
{/snippet}

<div class="grid gap-x-10 gap-y-6 tabular-nums md:grid-cols-2">
	<section
		class={[
			'rounded-2xl p-5 md:col-span-2',
			report.varianceCents === null
				? 'bg-field'
				: report.varianceCents === 0
					? 'bg-brand-soft text-brand'
					: 'bg-warning-soft text-warning'
		]}
	>
		{#if report.varianceCents === null}
			<p class="text-xl font-semibold">Drawer not counted</p>
			<p class="mt-1 text-sm text-muted">The period was reset before anyone counted the drawer.</p>
		{:else}
			<p class="text-3xl font-semibold">
				{varianceLabel(report.varianceCents)}{report.varianceCents === 0 ? '' : ` ${money(Math.abs(report.varianceCents))}`}
			</p>
			<p class="mt-1 text-sm">
				{#if report.changeErrorImpactCents !== 0}
					Wrong change explains {report.changeErrorImpactCents < 0 ? 'a shortage' : 'an overage'} of
					{money(Math.abs(report.changeErrorImpactCents))}.
				{:else if report.changeAttempts > 0}
					Every guest got the correct change.
				{:else}
					No change was given this shift.
				{/if}
			</p>
		{/if}
	</section>
	<dl>
		<h3 class="mb-1 font-semibold">Drawer</h3>
		{@render row('Opening float', money(report.openingFloatCents))}
		{@render row('Cash sales', money(report.cashSalesCents))}
		{@render row('Expected cash', money(report.expectedCashCents), true)}
		{@render row('Counted cash', report.countedCashCents === null ? 'Not counted' : money(report.countedCashCents), true)}
		{@render row('Wrong change given', `${report.changeErrors} of ${report.changeAttempts}`)}
	</dl>
	<dl>
		<h3 class="mb-1 font-semibold">Sales</h3>
		{@render row('Orders', String(report.orderCount))}
		{@render row('Gross sales', money(report.grossSalesCents))}
		{@render row(`Comps (${report.compCount})`, deduction(report.compCents))}
		{@render row('Discounts', deduction(report.discountCents))}
		{@render row('Net sales', money(report.netSalesCents), true)}
		{@render row('Tax', money(report.taxCents))}
	</dl>
	<dl>
		<h3 class="mb-1 font-semibold">Tenders</h3>
		{@render row(`Cash (${report.cashPaymentCount})`, money(report.cashSalesCents))}
		{@render row(`Card (${report.cardPaymentCount})`, money(report.cardSalesCents))}
		{@render row('Card tips', money(report.cardTipCents))}
		{@render row(`Voids (${report.voidCount})`, money(report.voidCents))}
	</dl>
	<dl>
		<h3 class="mb-1 font-semibold">Top items</h3>
		{#each report.topItems as item (item.name)}
			{@render row(`${item.qty} × ${item.name}`, money(item.salesCents))}
		{:else}
			<p class="py-1.5 text-muted">Nothing sold.</p>
		{/each}
	</dl>
</div>
