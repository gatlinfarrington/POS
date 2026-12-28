<script lang="ts">
	import type { Classroom, Order } from '#lib/contracts/index.js';
	import { dateTime, discountLabel, money, orderLabel, paymentLabel, percent } from '../shared/format.js';

	let { order, classroom, checkKey }: { order: Order; classroom: Classroom; checkKey?: string } =
		$props();

	const lines = $derived(order.lines.filter((line) => line.status !== 'voided'));
	const isSplit = $derived(order.split.mode !== 'none');
	const checks = $derived(checkKey ? order.checks.filter((c) => c.key === checkKey) : order.checks);
	const payments = $derived(
		checkKey ? order.payments.filter((p) => p.checkKey === checkKey) : order.payments
	);
</script>

<div class="center">
	<div class="big">{classroom.name}</div>
	<div>{orderLabel(order)}{order.tableNumber ? `, order #${order.number}` : ''}</div>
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
<hr class="rule" />
<div class="row"><span>Subtotal</span><span>{money(order.totals.grossCents)}</span></div>
{#if order.totals.compCents > 0}
	<div class="row"><span>Comps</span><span>-{money(order.totals.compCents)}</span></div>
{/if}
{#if order.discount}
	<div class="row">
		<span>{discountLabel(order.discount)}</span><span>-{money(order.totals.discountCents)}</span>
	</div>
{/if}
<div class="row">
	<span>Tax {percent(order.taxRateBps)}</span><span>{money(order.totals.taxCents)}</span>
</div>
<div class="row big"><span>Total</span><span>{money(order.totals.totalCents)}</span></div>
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
