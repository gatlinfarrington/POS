<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ChefHat from '@lucide/svelte/icons/chef-hat';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Plus from '@lucide/svelte/icons/plus';
	import { onMount } from 'svelte';
	import { api } from '#lib/client/api.js';
	import { RealtimeFeed } from '#lib/client/realtime.svelte.js';
	import { brand } from '#lib/config/brand.js';
	import type { FloorTable, KitchenTicket, MenuItem, OrderLine, ScenarioRun } from '#lib/contracts/index.js';
	import type { Discount } from '#lib/domain/money.js';
	import type { Split } from '#lib/domain/order.js';
	import ApprovalModal, { type ApprovalRequest } from '#lib/features/pos/ApprovalModal.svelte';
	import CheckoutModal from '#lib/features/pos/CheckoutModal.svelte';
	import CheckPanel from '#lib/features/pos/CheckPanel.svelte';
	import DiscountModal from '#lib/features/pos/DiscountModal.svelte';
	import FloorPlan from '#lib/features/pos/FloorPlan.svelte';
	import ItemModal, { type ItemEdit } from '#lib/features/pos/ItemModal.svelte';
	import LineModal from '#lib/features/pos/LineModal.svelte';
	import MenuGrid from '#lib/features/pos/MenuGrid.svelte';
	import { PosState, type LineDraft } from '#lib/features/pos/pos.svelte.js';
	import ResultModal from '#lib/features/pos/ResultModal.svelte';
	import ScenarioBanner from '#lib/features/pos/ScenarioBanner.svelte';
	import ScenarioPicker from '#lib/features/pos/ScenarioPicker.svelte';
	import SeatModal from '#lib/features/pos/SeatModal.svelte';
	import SignIn from '#lib/features/pos/SignIn.svelte';
	import SplitModal from '#lib/features/pos/SplitModal.svelte';
	import TransferModal from '#lib/features/pos/TransferModal.svelte';
	import { printer } from '#lib/features/print/printer.svelte.js';
	import { money, orderLabel } from '#lib/features/shared/format.js';
	import OperationalBar from '#lib/features/shared/OperationalBar.svelte';
	import { Button, Modal, SegmentedControl, toast } from '#lib/ui/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The terminal keeps itself current over the event stream after the first load.
	// svelte-ignore state_referenced_locally
	const pos = new PosState(data.pos);
	const feed = new RealtimeFeed();
	onMount(() => feed.connect(pos.onEvent));

	type Dialog = 'split' | 'discount' | 'transfer' | 'print' | 'pay' | 'scenarios' | null;
	let dialog = $state<Dialog>(null);
	let seating = $state.raw<FloorTable | null>(null);
	let editing = $state.raw<ItemEdit | null>(null);
	let firedLine = $state.raw<OrderLine | null>(null);
	let approval = $state.raw<ApprovalRequest | null>(null);
	let result = $state.raw<ScenarioRun | null>(null);
	/** Small screens show the menu or the check, not both. */
	let pane = $state<'menu' | 'check'>('menu');

	const order = $derived(pos.order);
	const partySize = $derived(order?.type === 'dine_in' ? order.partySize : 0);
	const showOrder = $derived(order !== null || pos.mode === 'counter');
	const menuItems = $derived(pos.menu.categories.flatMap((category) => category.items));
	const close = () => (dialog = null);

	// The order can disappear under an open dialog when a teacher resets the period.
	$effect(() => {
		if (!order) {
			firedLine = null;
			approval = null;
			if (dialog !== 'scenarios') dialog = null;
		}
	});

	async function selectTable(table: FloorTable) {
		pane = 'menu';
		if (table.order) await pos.openOrder(table.order.id);
		else if (table.status === 'dirty') {
			if (await pos.act(() => api.cleanTable(table.id))) toast.success(`Table ${table.number} is clean`);
		} else seating = table;
	}

	async function seat(size: number) {
		const table = seating;
		if (table && (await pos.seatTable(table.id, size))) seating = null;
	}

	const plain = (): LineDraft => ({
		qty: 1,
		seat: pos.seat,
		optionIds: [],
		allergies: [],
		note: ''
	});

	function pickItem(item: MenuItem) {
		if (item.groups.length > 0) editing = { item, line: null, seat: pos.seat };
		else void pos.addLine(item, { ...plain(), seat: order?.type === 'dine_in' ? pos.seat : 0 });
	}

	function openLine(line: OrderLine) {
		if (line.status === 'fired') {
			firedLine = line;
			return;
		}
		const item = menuItems.find((candidate) => candidate.id === line.menuItemId);
		if (item) editing = { item, line, seat: line.seat };
		else void pos.change((id) => api.removeLine(id, line.id));
	}

	async function saveItem(draft: LineDraft) {
		if (!editing) return;
		const { item, line } = editing;
		const seat = partySize > 0 ? draft.seat : 0;
		const saved = line
			? await pos.change((id) => api.updateLine(id, line.id, { ...draft, seat }))
			: await pos.addLine(item, { ...draft, seat });
		if (saved) editing = null;
	}

	async function removeItem() {
		const line = editing?.line;
		if (line && (await pos.change((id) => api.removeLine(id, line.id)))) editing = null;
	}

	async function moveLine(seat: number) {
		const line = firedLine;
		if (line && (await pos.change((id) => api.updateLine(id, line.id, { seat })))) firedLine = null;
	}

	function askComp() {
		const line = firedLine!;
		firedLine = null;
		approval = {
			title: line.comped ? `Remove the comp on ${line.name}` : `Comp ${line.name}`,
			reasons: line.comped
				? ['Comped by mistake']
				: ['Cooked wrong', 'Long wait', 'Guest unhappy', 'Staff meal'],
			apply: (sign) => pos.approved((id) => api.compLine(id, line.id, !line.comped, sign))
		};
	}

	function askVoid() {
		const line = firedLine!;
		firedLine = null;
		approval = {
			title: `Void ${line.name}`,
			reasons: ['Rung in by mistake', 'Guest changed their mind', 'Kitchen is out'],
			apply: (sign) => pos.approved((id) => api.voidLine(id, line.id, sign))
		};
	}

	function askDiscount(discount: Discount | null, reason?: string) {
		dialog = null;
		approval = {
			title: discount ? 'Approve discount' : 'Remove discount',
			reasons: discount
				? [...(reason ? [reason] : []), 'Coupon', 'Teacher approved']
				: ['Applied by mistake'],
			apply: (sign) => pos.approved((id) => api.discount(id, discount, sign))
		};
	}

	const saveSplit = async (split: Split) => {
		if (await pos.change((id) => api.split(id, split))) close();
	};

	const transfer = async (tableId: string) => {
		if (await pos.change((id) => api.transfer(id, tableId))) close();
	};

	async function fire() {
		if (await pos.change(api.fire)) toast.success('Sent to the kitchen');
	}

	async function dropCheck() {
		if (await pos.change(api.dropCheck)) printReceipt();
	}

	function printReceipt(checkKey?: string) {
		if (!order) return;
		void printer.print({
			kind: 'receipt',
			order,
			classroom: pos.classroom,
			...(checkKey ? { checkKey } : {})
		});
	}

	function printTicket() {
		if (!order) return;
		const lines = order.lines.filter((line) => line.status !== 'pending');
		const ticket: KitchenTicket = {
			id: order.id,
			orderId: order.id,
			orderNumber: order.number,
			round: 1,
			type: order.type,
			tableNumber: order.tableNumber,
			serverName: order.serverName,
			status: 'active',
			firedAt: new Date().toISOString(),
			readyAt: null,
			lines: lines.map((line) => ({
				...line,
				modifiers: line.modifiers.map((modifier) => modifier.name),
				voided: line.status === 'voided'
			}))
		};
		void printer.print({ kind: 'ticket', ticket });
	}

	async function finishCheckout() {
		dialog = null;
		if (order?.status === 'closed') {
			pos.leaveOrder();
			if (pos.run) toast('Finished? Submit your scenario for grading.');
		}
	}

	async function submitScenario() {
		await pos.act(async () => {
			result = await api.submitRun(pos.run!.id);
			pos.run = null;
			pos.order = null;
		});
	}

	async function startScenario(id: string) {
		if (await pos.startScenario(id)) {
			dialog = null;
			result = null;
			pane = 'menu';
		}
	}
</script>

<svelte:head><title>Register | {brand.name}</title></svelte:head>

<div class="flex h-dvh flex-col overflow-hidden">
	<OperationalBar classroomName={pos.classroom.name} status={feed.status}>
		{#if pos.user}
			<SegmentedControl
				label="Service mode"
				size="sm"
				options={[
					{ value: 'dining', label: 'Dining room' },
					{ value: 'counter', label: 'Counter' }
				]}
				value={pos.mode}
				onchange={(mode) => pos.setMode(mode as 'dining' | 'counter')}
			/>
			<div class="ml-auto flex items-center gap-1">
				<button
					type="button"
					onclick={() => (dialog = 'scenarios')}
					aria-label="Graded scenarios"
					class="flex min-h-12 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted transition duration-200 ease-glide hover:bg-field hover:text-ink"
				>
					<GraduationCap class="size-5" /><span class="hidden lg:inline">Scenarios</span>
				</button>
				<a
					href="/kds"
					target="_blank"
					aria-label="Open the kitchen display in a new tab"
					class="flex min-h-12 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted transition duration-200 ease-glide hover:bg-field hover:text-ink"
				>
					<ChefHat class="size-5" /><span class="hidden lg:inline">Kitchen</span>
				</a>
				<button
					type="button"
					onclick={pos.signOut}
					aria-label={`Sign out ${pos.user.displayName}`}
					class="flex min-h-12 items-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold transition duration-200 ease-glide hover:border-line hover:bg-paper"
				>
					<span class="hidden max-w-28 truncate sm:inline">{pos.user.displayName}</span>
					<LogOut class="size-4 text-muted" />
				</button>
			</div>
		{/if}
	</OperationalBar>

	{#if !pos.user}
		<SignIn {pos} demoPins={data.demoPins} />
	{:else}
		{#if pos.run && pos.scenario}
			<ScenarioBanner scenario={pos.scenario} busy={pos.busy} onsubmit={submitScenario} onquit={pos.quitScenario} />
		{/if}

		{#if !showOrder}
			<FloorPlan tables={pos.tables} disabled={pos.busy} onselect={selectTable} />
		{:else}
			<div class="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-border bg-surface px-3 py-2 [scrollbar-width:none]">
				{#if pos.mode === 'dining'}
					<Button size="sm" class="min-h-12" onclick={pos.leaveOrder}><ArrowLeft class="size-4" />Floor plan</Button>
				{:else}
					<Button size="sm" class="min-h-12" variant={order ? 'secondary' : 'ink'} onclick={pos.leaveOrder}>
						<Plus class="size-4" />New order
					</Button>
					{#each pos.counterOrders as open (open.id)}
						<Button
							size="sm"
							class="min-h-12"
							variant={open.id === order?.id ? 'ink' : 'secondary'}
							onclick={() => pos.openOrder(open.id)}
						>
							#{open.number} <span class="tabular-nums opacity-75">{money(open.totalCents)}</span>
						</Button>
					{/each}
				{/if}
				<div class="ml-auto md:hidden">
					<SegmentedControl
						label="Show"
						size="sm"
						options={[
							{ value: 'menu', label: 'Menu' },
							{ value: 'check', label: `Check${order?.lines.length ? ` (${order.lines.length})` : ''}` }
						]}
						value={pane}
						onchange={(next) => (pane = next as typeof pane)}
					/>
				</div>
			</div>
			<div class="flex min-h-0 flex-1">
				<div class={['min-h-0 min-w-0 flex-1 md:flex', pane === 'menu' ? 'flex' : 'hidden']}>
					<MenuGrid menu={pos.menu} disabled={pos.busy || pos.hasPayments} onpick={pickItem} />
				</div>
				<div
					class={[
						'min-h-0 w-full shrink-0 border-border md:flex md:w-80 md:border-l lg:w-96',
						pane === 'check' ? 'flex' : 'hidden'
					]}
				>
					<CheckPanel
						{pos}
						online={openLine}
						onfire={fire}
						onpay={() => (dialog = 'pay')}
						onsplit={() => (dialog = 'split')}
						ondiscount={() => (dialog = 'discount')}
						ontransfer={() => (dialog = 'transfer')}
						onprint={() => (dialog = 'print')}
						ondropcheck={dropCheck}
						onclose={pos.closeEmpty}
					/>
				</div>
			</div>
		{/if}
	{/if}
</div>

<SeatModal table={seating} onclose={() => (seating = null)} onseat={seat} />

{#if editing}
	<ItemModal
		edit={editing}
		{partySize}
		busy={pos.busy}
		onclose={() => (editing = null)}
		onsave={saveItem}
		onremove={removeItem}
	/>
{/if}
{#if firedLine}
	<LineModal
		line={firedLine}
		{partySize}
		busy={pos.busy}
		onclose={() => (firedLine = null)}
		onmove={moveLine}
		oncomp={askComp}
		onvoid={askVoid}
	/>
{/if}
{#if approval}
	<ApprovalModal request={approval} isDemo={pos.classroom.isDemo} onclose={() => (approval = null)} />
{/if}
{#if dialog === 'scenarios'}
	<ScenarioPicker
		scenarios={pos.scenarios}
		canRun={pos.user?.role === 'server'}
		busy={pos.busy}
		onclose={close}
		onstart={startScenario}
	/>
{/if}
{#if order}
	{#if dialog === 'split'}
		<SplitModal {order} busy={pos.busy} onclose={close} onsave={saveSplit} />
	{:else if dialog === 'discount'}
		<DiscountModal current={order.discount} onclose={close} onchoose={askDiscount} />
	{:else if dialog === 'transfer'}
		<TransferModal tables={pos.tables} partySize={order.partySize} busy={pos.busy} onclose={close} ontransfer={transfer} />
	{:else if dialog === 'print'}
		<Modal open onclose={close} title={`Print ${orderLabel(order)}`} size="sm">
			<div class="grid gap-2">
				<Button size="lg" onclick={() => printReceipt()}>Print Receipt</Button>
				<Button size="lg" disabled={!order.lines.some((l) => l.status !== 'pending')} onclick={printTicket}>
					Print Kitchen Ticket
				</Button>
			</div>
		</Modal>
	{:else if dialog === 'pay'}
		<CheckoutModal {pos} onclose={finishCheckout} onprint={printReceipt} />
	{/if}
{/if}
{#if result}
	<ResultModal run={result} busy={pos.busy} onclose={() => (result = null)} onretry={() => startScenario(result!.scenarioId)} />
{/if}
