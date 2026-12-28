<script lang="ts">
	import type { Classroom, Shift } from '#lib/contracts/index.js';
	import { varianceLabel } from '#lib/domain/reconciliation.js';
	import { dateTime, deduction, money } from '../shared/format.js';

	let { shift, classroom }: { shift: Shift; classroom: Classroom } = $props();
	const report = $derived(shift.report!);
</script>

{#snippet row(label: string, value: string, strong = false)}
	<div class={['row', strong && 'strong']}><span>{label}</span><span>{value}</span></div>
{/snippet}

<div class="center">
	<div class="big">Z-REPORT #{shift.number}</div>
	<div>{classroom.name}</div>
	<div>Opened {dateTime(shift.openedAt)}</div>
	{#if shift.closedAt}<div>Closed {dateTime(shift.closedAt)}</div>{/if}
	{#if shift.countedBy}<div>Counted by {shift.countedBy}</div>{/if}
</div>
<hr class="rule" />
<div class="strong">SALES</div>
{@render row('Orders', String(report.orderCount))}
{@render row('Gross sales', money(report.grossSalesCents))}
{@render row(`Comps (${report.compCount})`, deduction(report.compCents))}
{@render row('Discounts', deduction(report.discountCents))}
{@render row('Net sales', money(report.netSalesCents), true)}
{@render row('Tax', money(report.taxCents))}
{@render row('Total collected', money(report.totalCollectedCents), true)}
{@render row(`Voids (${report.voidCount})`, money(report.voidCents))}
<hr class="rule" />
<div class="strong">TENDERS</div>
{@render row(`Cash (${report.cashPaymentCount})`, money(report.cashSalesCents))}
{@render row(`Card (${report.cardPaymentCount})`, money(report.cardSalesCents))}
{@render row('Card tips', money(report.cardTipCents))}
<hr class="rule" />
<div class="strong">DRAWER</div>
{@render row('Opening float', money(report.openingFloatCents))}
{@render row('Expected cash', money(report.expectedCashCents))}
{#if report.varianceCents === null || report.countedCashCents === null}
	{@render row('Counted cash', 'Not counted')}
{:else}
	{@render row('Counted cash', money(report.countedCashCents))}
	<div class="row big">
		<span>{varianceLabel(report.varianceCents)}</span>
		<span>{money(Math.abs(report.varianceCents))}</span>
	</div>
{/if}
{#if report.changeAttempts > 0}
	{@render row('Wrong change given', `${report.changeErrors} of ${report.changeAttempts}`)}
{/if}
{#if report.topItems.length}
	<hr class="rule" />
	<div class="strong">TOP ITEMS</div>
	{#each report.topItems as item (item.name)}
		{@render row(`${item.qty} ${item.name}`, money(item.salesCents))}
	{/each}
{/if}
<hr class="rule" />
<div class="row"><span>Student</span><span>________________</span></div>
<div class="row"><span>Teacher</span><span>________________</span></div>
<div class="center">Training report. No real sales.</div>
