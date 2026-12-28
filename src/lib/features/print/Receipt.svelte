<script lang="ts">
	import type { Classroom, Order } from '#lib/contracts/index.js';
	import { seatShares } from '#lib/domain/order.js';
	import { dateTime, discountLabel, money, orderLabel, paymentLabel, percent, seatLabel } from '../shared/format.js';

	let { order, classroom, checkKey }: { order: Order; classroom: Classroom; checkKey?: string } =
		$props();

	/** A by-seat check lists only that seat's items and amounts. */
	const share = $derived(
		checkKey && order.split.mode === 'seat'
			? seatShares(order.lines, order.totals).find((s) => `seat-${s.seat}` === checkKey)
			: undefined
	);
	const lines = $derived(
		order.lines.filter((line) => line.status !== 'voided' && (!share || line.seat === share.seat))
	);
	const amounts = $derived(
		share
			? { subtotal: share.subtotal, comps: 0, discount: share.discount, tax: share.tax, total: share.total }
			: {
					subtotal: order.totals.grossCents,
					comps: order.totals.compCents,
					discount: order.totals.discountCents,
					tax: order.totals.taxCents,
					total: order.totals.totalCents
				}
	);
	const isSplit = $derived(order.split.mode !== 'none' && !share);
	const checks = $derived(checkKey ? order.checks.filter((c) => c.key === checkKey) : order.checks);
	const payments = $derived(
		checkKey ? order.payments.filter((p) => p.checkKey === checkKey) : order.payments
	);
</script>

<div class="center">
	<div class="big">{classroom.name}</div>
	<div>{orderLabel(order)}{order.tableNumber ? `, order #${order.number}` : ''}</div>
	{#if share}<div class="strong">{seatLabel(share.seat)}</div>{/if}
	<div>Server: {order.serverName}</div>
	<div>{dateTime(order.closedAt ?? order.createdAt)}</div>
</div>
<hr class="rule" />
{#each lines as line (line.id)}
	<div class="row">
		<span>{line.qty} {line.name}</span>
		<span>{line.comped ? 'COMP' : money(line.unitPriceCents * line.qty)}</span>
	</div>
	{#each line.modifiers as modifier (modifier.optionId)}
		<div class="indent">{modifier.name}</div>
	{/each}
{/each}
{#if share && share.shared > 0}
	<div class="row"><span>Part of shared items</span><span>{money(share.shared)}</span></div>
{/if}
<hr class="rule" />
<div class="row"><span>Subtotal</span><span>{money(amounts.subtotal)}</span></div>
{#if amounts.comps > 0}
	<div class="row"><span>Comps</span><span>-{money(amounts.comps)}</span></div>
{/if}
{#if order.discount}
	<div class="row">
		<span>{discountLabel(order.discount)}</span><span>-{money(amounts.discount)}</span>
	</div>
{/if}
<div class="row">
	<span>Tax {percent(order.taxRateBps)}</span><span>{money(amounts.tax)}</span>
</div>
<div class="row big"><span>Total</span><span>{money(amounts.total)}</span></div>
{#if isSplit}
	<hr class="rule" />
	{#each checks as check (check.key)}
		<div class="row strong"><span>{check.label}</span><span>{money(check.totalCents)}</span></div>
	{/each}
{/if}
{#if payments.length}
	<hr class="rule" />
	{#each payments as payment (payment.id)}
		<div class="row"><span>{paymentLabel(payment)}</span><span>{money(payment.tenderedCents)}</span></div>
		{#if payment.tipCents > 0}
			<div class="row indent"><span>Includes tip</span><span>{money(payment.tipCents)}</span></div>
		{/if}
		{#if payment.method === 'cash'}
			<div class="row indent"><span>Change</span><span>{money(payment.changeGivenCents)}</span></div>
		{/if}
	{/each}
{:else}
	<hr class="rule" />
	<div class="row"><span>Tip</span><span>______________</span></div>
	<div class="row"><span>Total</span><span>______________</span></div>
{/if}
<hr class="rule" />
<div class="center">
	<div class="strong">TRAINING RECEIPT</div>
	<div>No real payment was processed.</div>
</div>
