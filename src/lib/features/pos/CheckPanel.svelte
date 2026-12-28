<script lang="ts">
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import BadgePercent from '@lucide/svelte/icons/badge-percent';
	import Flame from '@lucide/svelte/icons/flame';
	import Lock from '@lucide/svelte/icons/lock';
	import Printer from '@lucide/svelte/icons/printer';
	import Split from '@lucide/svelte/icons/split';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { OrderLine } from '#lib/contracts/index.js';
	import { Badge, Button } from '#lib/ui/index.js';
	import { allergenLabel, discountLabel, money, orderLabel, percent, seatLabel } from '../shared/format.js';
	import type { PosState } from './pos.svelte.js';

	let {
		pos,
		online,
		onfire,
		onpay,
		onsplit,
		ondiscount,
		ontransfer,
		onprint,
		ondropcheck,
		onclose
	}: {
		pos: PosState;
		online: (line: OrderLine) => void;
		onfire: () => void;
		onpay: () => void;
		onsplit: () => void;
		ondiscount: () => void;
		ontransfer: () => void;
		onprint: () => void;
		ondropcheck: () => void;
		/** Closes an empty or fully comped check. */
		onclose: () => void;
	} = $props();

	const order = $derived(pos.order);
	const isDineIn = $derived(order?.type === 'dine_in');
	const seats = $derived(
		isDineIn ? Array.from({ length: order!.partySize + 1 }, (_, i) => (i + 1) % (order!.partySize + 1)) : [0]
	);
	const groups = $derived(
		seats
			.map((seat) => ({ seat, lines: order?.lines.filter((line) => line.seat === seat) ?? [] }))
			.filter((group) => group.lines.length > 0)
	);
	const pendingCount = $derived(order?.lines.filter((line) => line.status === 'pending').length ?? 0);
	const nothingDue = $derived(order !== null && order.totals.totalCents === 0 && pendingCount === 0);
	const canPay = $derived(order !== null && order.totals.totalCents > 0 && (!isDineIn || pendingCount === 0));
	const locked = $derived(pos.busy || pos.hasPayments);
	const tool =
		'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-medium text-muted transition duration-150 ease-glide hover:bg-field hover:text-ink active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40';
</script>

<aside aria-label="Check" class="flex min-h-0 w-full flex-col bg-surface">
	{#if !order}
		<div class="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
			<h2 class="text-lg font-semibold">New counter order</h2>
			<p class="max-w-56 text-muted">Tap the guest's first item to start their check.</p>
		</div>
	{:else}
		<header class="border-b border-border-subtle px-4 py-3">
			<div class="flex items-center justify-between gap-2">
				<h2 class="text-lg font-semibold">{orderLabel(order)}</h2>
				{#if order.scenarioRunId}<Badge tone="brand">Graded</Badge>{/if}
			</div>
			<p class="text-sm text-muted">
				{#if isDineIn}Order #{order.number}, {order.partySize} {order.partySize === 1 ? 'guest' : 'guests'},{/if}
				{order.serverName}
			</p>
			{#if isDineIn}
				<div class="mt-2.5 flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Add new items to">
					{#each seats as seat (seat)}
						<button
							type="button"
							aria-pressed={pos.seat === seat}
							onclick={() => (pos.seat = seat)}
							class={[
								'min-h-12 min-w-14 flex-1 rounded-xl border px-3 text-sm font-semibold whitespace-nowrap transition duration-150 ease-glide',
								pos.seat === seat
									? 'border-brand bg-brand-soft text-brand'
									: 'border-border text-muted hover:border-line'
							]}
						>
							{seatLabel(seat)}
						</button>
					{/each}
				</div>
			{/if}
		</header>

		<div class="min-h-0 flex-1 overflow-y-auto px-2 py-2">
			{#each groups as group (group.seat)}
				{#if isDineIn}
					<h3 class="px-2 pt-2 pb-1 text-sm font-semibold text-muted">{seatLabel(group.seat)}</h3>
				{/if}
				<ul>
					{#each group.lines as line (line.id)}
						{const voided = $derived(line.status === 'voided')}
						<li>
							<button
								type="button"
								disabled={locked || voided}
								onclick={() => online(line)}
								class="block min-h-12 w-full rounded-xl px-2 py-2 text-left transition duration-150 ease-glide enabled:hover:bg-paper enabled:active:bg-field"
							>
								<span class="flex items-start justify-between gap-3">
									<span class={['font-medium', voided && 'text-muted line-through']}>
										{#if line.qty > 1}<span class="font-semibold tabular-nums">{line.qty}×</span>{/if}
										{line.name}
									</span>
									<span class={['tabular-nums', (voided || line.comped) && 'text-muted line-through']}>
										{money(line.unitPriceCents * line.qty)}
									</span>
								</span>
								{#if line.modifiers.length}
									<span class="mt-0.5 block text-sm text-muted">
										{line.modifiers.map((modifier) => modifier.name).join(', ')}
									</span>
								{/if}
								{#if line.note}<span class="mt-0.5 block text-sm text-muted italic">{line.note}</span>{/if}
								<span class="mt-1 flex flex-wrap gap-1.5 empty:hidden">
									{#if line.allergies.length}
										<Badge tone="danger" solid>
											<TriangleAlert class="size-3.5" aria-hidden="true" />
											{line.allergies.map((allergen) => allergenLabel[allergen]).join(', ')} allergy
										</Badge>
									{/if}
									{#if voided}<Badge tone="danger">Void</Badge>{/if}
									{#if line.comped}<Badge tone="brand">Comped</Badge>{/if}
									{#if line.status === 'fired'}
										<Badge><Lock class="size-3" aria-hidden="true" />Fired</Badge>
									{:else if line.status === 'pending'}
										<Badge tone="warning">Not sent</Badge>
									{/if}
								</span>
							</button>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="px-6 py-12 text-center text-muted">Tap menu items to add them here.</p>
			{/each}
		</div>

		<div class="border-t border-border-subtle bg-paper px-4 py-3">
			<dl class="grid gap-0.5 text-sm tabular-nums">
				<div class="flex justify-between text-muted">
					<dt>Subtotal</dt><dd>{money(order.totals.grossCents)}</dd>
				</div>
				{#if order.totals.compCents > 0}
					<div class="flex justify-between text-brand">
						<dt>Comps</dt><dd>-{money(order.totals.compCents)}</dd>
					</div>
				{/if}
				{#if order.discount}
					<div class="flex justify-between text-brand">
						<dt>{discountLabel(order.discount)}</dt><dd>-{money(order.totals.discountCents)}</dd>
					</div>
				{/if}
				<div class="flex justify-between text-muted">
					<dt>Tax ({percent(order.taxRateBps)})</dt><dd>{money(order.totals.taxCents)}</dd>
				</div>
				<div class="flex justify-between text-lg font-semibold">
					<dt>Total</dt><dd>{money(order.totals.totalCents)}</dd>
				</div>
				{#if order.split.mode !== 'none'}
					{#each order.checks as check (check.key)}
						<div class="flex justify-between text-muted">
							<dt>{check.label}</dt>
							<dd>{check.dueCents <= 0 && check.totalCents > 0 ? 'Paid' : money(check.dueCents)}</dd>
						</div>
					{/each}
				{:else if pos.hasPayments}
					<div class="flex justify-between font-semibold text-warning">
						<dt>Still due</dt><dd>{money(order.checks[0]?.dueCents ?? 0)}</dd>
					</div>
				{/if}
			</dl>

			<div class={['mt-2 grid gap-1', isDineIn ? 'grid-cols-4' : 'grid-cols-3']}>
				<button type="button" class={tool} disabled={locked || !order.lines.length} onclick={onsplit}>
					<Split class="size-5" />Split
				</button>
				<button type="button" class={tool} disabled={locked || !order.lines.length} onclick={ondiscount}>
					<BadgePercent class="size-5" />Discount
				</button>
				{#if isDineIn}
					<button type="button" class={tool} disabled={pos.busy} onclick={ontransfer}>
						<ArrowLeftRight class="size-5" />Transfer
					</button>
				{/if}
				<button type="button" class={tool} disabled={!order.lines.length} onclick={onprint}>
					<Printer class="size-5" />Print
				</button>
			</div>

			<div class="mt-2 grid grid-cols-2 gap-2">
				{#if pendingCount > 0}
					<Button
						variant={isDineIn ? 'primary' : 'secondary'}
						size="lg"
						loading={pos.busy}
						onclick={onfire}
						class={isDineIn ? 'col-span-2' : ''}
					>
						<Flame class="size-5" />{isDineIn ? 'Fire to Kitchen' : 'Fire'}
					</Button>
				{:else if isDineIn && order.lines.length && !nothingDue}
					<Button
						size="lg"
						class="px-3 whitespace-nowrap"
						disabled={pos.busy || pos.table?.status === 'check_dropped'}
						onclick={ondropcheck}
					>
						{pos.table?.status === 'check_dropped' ? 'Dropped' : 'Drop check'}
					</Button>
				{/if}
				{#if nothingDue}
					<Button size="lg" class="col-span-2" loading={pos.busy} onclick={onclose}>
						{order.lines.length ? 'Close check, nothing due' : isDineIn ? 'Release table' : 'Cancel order'}
					</Button>
				{:else if canPay}
					<Button
						variant="primary"
						size="lg"
						disabled={pos.busy}
						onclick={onpay}
						class={!isDineIn && pendingCount === 0 ? 'col-span-2' : ''}
					>
						Pay
					</Button>
				{/if}
			</div>
		</div>
	{/if}
</aside>
