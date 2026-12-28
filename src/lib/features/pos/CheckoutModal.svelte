<script lang="ts">
	import Banknote from '@lucide/svelte/icons/banknote';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import CreditCard from '@lucide/svelte/icons/credit-card';
	import Printer from '@lucide/svelte/icons/printer';
	import { api } from '#lib/client/api.js';
	import type { PaymentResult } from '#lib/contracts/index.js';
	import { calculateTip, changeBreakdown, parseDollars, tenderCash } from '#lib/domain/money.js';
	import { Badge, Button, Input, Modal, SegmentedControl } from '#lib/ui/index.js';
	import { money, orderLabel } from '../shared/format.js';
	import type { PosState } from './pos.svelte.js';

	let {
		pos,
		onclose,
		onprint
	}: { pos: PosState; onclose: () => void; onprint: (checkKey?: string) => void } = $props();

	const CARD_DELAY_MS = 1100;
	const bills = [500, 1000, 2000, 5000, 10_000];
	const tipRates = [1500, 1800, 2000];

	const order = $derived(pos.order!);
	const firstDue = () => order.checks.find((check) => check.dueCents > 0)?.key ?? 'all';

	let checkKey = $state(firstDue());
	let method = $state('cash');
	let tendered = $state(0);
	let customCash = $state('');
	let change = $state('');
	let entry = $state<'tap' | 'chip' | 'swipe'>('tap');
	let tip = $state<number | 'custom'>(0);
	let customTip = $state('');
	let processing = $state(false);
	let result = $state.raw<PaymentResult | null>(null);

	const check = $derived(order.checks.find((c) => c.key === checkKey) ?? order.checks[0]!);
	const cash = $derived(tenderCash(Math.max(0, check.dueCents), tendered));
	const isTest = $derived(order.cashMode === 'test');
	const isPartial = $derived(tendered > 0 && tendered < check.dueCents);
	const enteredChange = $derived(parseDollars(change));
	const tipCents = $derived(
		tip === 'custom' ? (parseDollars(customTip) ?? 0) : calculateTip(check.netCents, tip)
	);
	const cashReady = $derived(tendered > 0 && (!isTest || isPartial || enteredChange !== null));

	function setTender(cents: number) {
		tendered = cents;
		customCash = '';
	}

	async function takeCash() {
		await pos.act(async () => {
			const paid = await api.pay(order.id, {
				method: 'cash',
				checkKey: check.key,
				tenderedCents: tendered,
				...(isTest && !isPartial ? { changeGivenCents: enteredChange ?? 0 } : {})
			});
			result = paid;
			pos.order = paid.order;
		});
	}

	async function runCard() {
		processing = true;
		await pos.act(async () => {
			await new Promise((resolve) => setTimeout(resolve, CARD_DELAY_MS));
			const paid = await api.pay(order.id, {
				method: 'card',
				checkKey: check.key,
				entry,
				tipCents
			});
			result = paid;
			pos.order = paid.order;
		});
		processing = false;
	}

	function next() {
		// The same check stays selected after a partial payment, so the rest can go on a card.
		if (check.dueCents <= 0) checkKey = firstDue();
		else method = 'card';
		result = null;
		setTender(0);
		change = '';
		tip = 0;
		customTip = '';
	}

	const choice = (active: boolean) => [
		'min-h-14 rounded-2xl border text-center font-semibold tabular-nums transition duration-150 ease-glide active:scale-[0.97]',
		active
			? 'border-brand bg-brand-soft text-brand ring-1 ring-brand'
			: 'border-border bg-surface hover:border-line'
	];
</script>

<Modal
	open
	onclose={processing ? () => {} : onclose}
	dismissible={!processing && !(result && order.status === 'closed')}
	title={result ? 'Payment recorded' : `Pay ${orderLabel(order)}`}
	size="lg"
>
	{#if result}
		{const { payment, changeCorrect } = $derived(result)}
		<div class="grid gap-5 text-center">
			{#if payment.method === 'cash' && changeCorrect === false}
				<div role="status" class="rounded-2xl border border-danger-border bg-danger-soft p-6">
					<CircleX class="mx-auto size-9 text-danger" aria-hidden="true" />
					<p class="mt-2 text-xl font-semibold">The change was off by {money(Math.abs(payment.changeGivenCents - payment.changeDueCents))}</p>
					<p class="mt-1 text-muted tabular-nums">
						You gave back {money(payment.changeGivenCents)}. The correct change was {money(payment.changeDueCents)}.
						The drawer will show the difference at closeout.
					</p>
				</div>
			{:else if payment.method === 'cash'}
				<div role="status" class="rounded-2xl border border-brand-border bg-brand-soft p-6">
					<CircleCheck class="mx-auto size-9 text-brand" aria-hidden="true" />
					{#if payment.changeDueCents > 0}
						<p class="mt-2 text-muted">{changeCorrect ? 'Exact change. You gave back' : 'Hand back'}</p>
						<p class="text-4xl font-semibold tabular-nums">{money(payment.changeDueCents)}</p>
						<p class="mt-2 text-muted tabular-nums">
							{changeBreakdown(payment.changeDueCents).map((d) => `${d.count} × ${d.label}`).join(', ')}
						</p>
					{:else}
						<p class="mt-2 text-xl font-semibold tabular-nums">{money(payment.amountCents)} cash received</p>
						<p class="mt-1 text-muted">No change due.</p>
					{/if}
				</div>
			{:else}
				<div role="status" class="rounded-2xl border border-brand-border bg-brand-soft p-6">
					<CircleCheck class="mx-auto size-9 text-brand" aria-hidden="true" />
					<p class="mt-2 text-xl font-semibold tabular-nums">Approved, {money(payment.tenderedCents)}</p>
					<p class="mt-1 text-muted tabular-nums">
						{payment.tipCents > 0 ? `Includes a ${money(payment.tipCents)} tip. ` : ''}Simulated card, nothing was charged.
					</p>
				</div>
			{/if}
			<div class="flex flex-wrap justify-center gap-2">
				<Button size="lg" onclick={() => onprint(order.split.mode === 'none' ? undefined : payment.checkKey)}>
					<Printer class="size-5" />Print Receipt
				</Button>
				{#if order.status === 'closed'}
					<Button size="lg" variant="primary" onclick={onclose}>Done</Button>
				{:else}
					<Button size="lg" variant="primary" onclick={next}>
						{check.dueCents > 0 ? `Collect the other ${money(check.dueCents)}` : 'Next check'}
					</Button>
				{/if}
			</div>
		</div>
	{:else}
		{#if order.checks.length > 1}
			<div class="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Guest check">
				{#each order.checks as option (option.key)}
					<button
						type="button"
						aria-pressed={option.key === check.key}
						disabled={option.dueCents <= 0}
						onclick={() => {
							checkKey = option.key;
							setTender(0);
						}}
						class={['px-3 py-2 disabled:opacity-50', ...choice(option.key === check.key)]}
					>
						<span class="block text-sm">{option.label}</span>
						<span class="block">{option.dueCents <= 0 ? 'Paid' : money(option.dueCents)}</span>
					</button>
				{/each}
			</div>
		{/if}

		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<p class="text-sm text-muted">Amount due</p>
				<p class="text-4xl font-semibold tracking-tight tabular-nums">{money(check.dueCents)}</p>
			</div>
			<SegmentedControl
				label="Payment method"
				options={[
					{ value: 'cash', label: 'Cash' },
					{ value: 'card', label: 'Card' }
				]}
				value={method}
				onchange={(next) => (method = next)}
			/>
		</div>

		{#if method === 'cash'}
			<div class="mt-6 grid gap-5 md:grid-cols-2">
				<div>
					<h3 class="mb-2 font-semibold">Cash from the guest</h3>
					<div class="grid grid-cols-3 gap-2">
						{#each bills as bill (bill)}
							<button type="button" class={choice(false)} onclick={() => setTender(tendered + bill)}>
								${bill / 100}
							</button>
						{/each}
						<button
							type="button"
							class={choice(tendered === check.dueCents)}
							onclick={() => setTender(check.dueCents)}
						>
							Exact
						</button>
					</div>
					<div class="mt-2 flex items-start gap-2">
						<Input
							label="Other cash amount"
							hideLabel
							placeholder="Other amount"
							prefix="$"
							inputmode="decimal"
							autocomplete="off"
							bind:value={customCash}
							oninput={() => (tendered = parseDollars(customCash) ?? 0)}
							class="flex-1"
						/>
						<Button variant="ghost" disabled={tendered === 0} onclick={() => setTender(0)}>Clear</Button>
					</div>
				</div>
				<div class="flex flex-col rounded-2xl border border-border bg-paper p-5">
					<div class="flex items-center justify-between">
						<span class="text-muted">Received</span>
						<span class="text-xl font-semibold tabular-nums">{money(tendered)}</span>
					</div>
					<hr class="my-4 border-dashed border-line" />
					{#if isPartial}
						<p class="font-semibold text-warning tabular-nums">Partial payment</p>
						<p class="mt-1 text-muted tabular-nums">
							{money(check.dueCents - tendered)} will still be due. You can take the rest on a card.
						</p>
					{:else if isTest}
						<div class="mb-2"><Badge tone="warning">Test mode</Badge></div>
						<Input
							label="Change you are handing back"
							hint="Work it out yourself. Your answer is recorded."
							prefix="$"
							inputmode="decimal"
							autocomplete="off"
							placeholder="0.00"
							disabled={tendered === 0}
							bind:value={change}
						/>
					{:else}
						<div class="flex items-baseline justify-between">
							<span class="text-muted">Change due</span>
							<span class="text-3xl font-semibold text-brand tabular-nums">{money(cash.changeDue)}</span>
						</div>
						{#if cash.changeDue > 0}
							<p class="mt-2 text-sm text-muted tabular-nums">
								Count back {changeBreakdown(cash.changeDue).map((d) => `${d.count} × ${d.label}`).join(', ')}
							</p>
						{/if}
						<p class="mt-auto pt-4 text-sm text-muted">Practice mode shows the change for you.</p>
					{/if}
				</div>
			</div>
			<div class="mt-6">
				<Button variant="primary" size="lg" block disabled={!cashReady} loading={pos.busy} onclick={takeCash}>
					<Banknote class="size-5" />Take {money(tendered)} cash
				</Button>
			</div>
		{:else}
			<div class="mt-6 grid gap-5">
				<div>
					<h3 class="mb-2 font-semibold">Guest's tip</h3>
					<div class="grid grid-cols-3 gap-2 sm:grid-cols-5">
						{#each tipRates as rate (rate)}
							<button type="button" aria-pressed={tip === rate} class={choice(tip === rate)} onclick={() => (tip = rate)}>
								<span class="block">{rate / 100}%</span>
								<span class="block text-sm font-normal opacity-75">{money(calculateTip(check.netCents, rate))}</span>
							</button>
						{/each}
						<button type="button" aria-pressed={tip === 'custom'} class={choice(tip === 'custom')} onclick={() => (tip = 'custom')}>
							Custom
						</button>
						<button type="button" aria-pressed={tip === 0} class={choice(tip === 0)} onclick={() => (tip = 0)}>
							No tip
						</button>
					</div>
					{#if tip === 'custom'}
						<Input label="Tip amount" prefix="$" inputmode="decimal" autocomplete="off" bind:value={customTip} class="mt-3 max-w-60" />
					{/if}
				</div>
				<div class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-paper p-5">
					<div>
						<p class="text-sm text-muted">Card total</p>
						<p class="text-3xl font-semibold tabular-nums">{money(check.dueCents + tipCents)}</p>
					</div>
					<SegmentedControl
						label="How the card is read"
						options={[
							{ value: 'tap', label: 'Tap' },
							{ value: 'chip', label: 'Chip' },
							{ value: 'swipe', label: 'Swipe' }
						]}
						value={entry}
						onchange={(next) => (entry = next as typeof entry)}
					/>
				</div>
				<Button variant="primary" size="lg" block loading={processing} onclick={runCard}>
					<CreditCard class={['size-5', processing && 'animate-pulse']} />
					{processing ? 'Reading card' : 'Run card'}
				</Button>
			</div>
		{/if}
	{/if}
</Modal>
