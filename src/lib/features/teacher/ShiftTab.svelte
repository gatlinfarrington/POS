<script lang="ts">
	import Printer from '@lucide/svelte/icons/printer';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { api } from '#lib/client/api.js';
	import type { Shift } from '#lib/contracts/index.js';
	import { countDrawer, DENOMINATIONS, parseDollars, type DenominationKey } from '#lib/domain/money.js';
	import { varianceLabel } from '#lib/domain/reconciliation.js';
	import { Badge, Button, Card, DataTable, Input, Modal, Select } from '#lib/ui/index.js';
	import { printer } from '../print/printer.svelte.js';
	import { dateTime, money } from '../shared/format.js';
	import ReportView from './ReportView.svelte';
	import type { TeacherState } from './teacher.svelte.js';

	let { teacher }: { teacher: TeacherState } = $props();

	const emptyCount = () =>
		Object.fromEntries(DENOMINATIONS.map(({ key }) => [key, ''])) as Record<DenominationKey, string>;

	let counts = $state(emptyCount());
	let countedBy = $state('Teacher');
	// svelte-ignore state_referenced_locally
	let float = $state((teacher.classroom.defaultFloatCents / 100).toFixed(2));
	let viewing = $state.raw<Shift | null>(null);

	const open = $derived(teacher.shifts.open);
	const drawer = $derived(
		Object.fromEntries(DENOMINATIONS.map(({ key }) => [key, Number(counts[key]) || 0])) as Record<
			DenominationKey,
			number
		>
	);
	const counted = $derived(countDrawer(drawer));
	const floatCents = $derived(parseDollars(float));

	async function close(event: SubmitEvent) {
		event.preventDefault();
		await teacher.act(async () => {
			viewing = await api.closeShift(countedBy, drawer);
			counts = emptyCount();
			await teacher.reloadShifts();
		});
	}

	const openShift = () =>
		teacher.act(async () => {
			if (floatCents === null) return;
			teacher.shifts = await api.openShift(floatCents);
		}, 'Drawer open. Students can take orders.');

	const print = (shift: Shift) =>
		printer.print({ kind: 'z-report', shift, classroom: teacher.classroom });
</script>

<div class="grid gap-5">
	{#if open}
		<Card
			title={`Close out shift ${open.number}`}
			description="Hand the device to a student to count. The expected amount stays hidden until they submit."
		>
			{#snippet actions()}
				<Button variant="ghost" disabled={teacher.busy} onclick={() => teacher.act(teacher.reloadShifts)}>
					<RefreshCw class="size-4" />Refresh
				</Button>
			{/snippet}
			<p class="text-sm text-muted tabular-nums">
				Opened {dateTime(open.openedAt)} with {money(open.openingFloatCents)}.
				{open.closedOrderCount}
				{open.closedOrderCount === 1 ? 'check' : 'checks'} closed so far.
			</p>
			{#if open.openOrders.length}
				<p role="status" class="mt-4 rounded-xl border border-warning-border bg-warning-soft px-4 py-3 text-sm font-medium text-warning">
					Still open: {open.openOrders.map((order) => `${order.label} (${order.serverName})`).join(', ')}. Settle
					them on the register before you close, or reset the period to discard them.
				</p>
			{/if}
			<form class="mt-5" onsubmit={close}>
				<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
					{#each DENOMINATIONS as denomination (denomination.key)}
						<Input
							label={denomination.label}
							inputmode="numeric"
							pattern={'\\d{0,4}'}
							maxlength={4}
							placeholder="0"
							autocomplete="off"
							suffix={money((Number(counts[denomination.key]) || 0) * denomination.cents)}
							bind:value={counts[denomination.key]}
							class="tabular-nums"
						/>
					{/each}
				</div>
				<div class="mt-5 flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border bg-paper p-5">
					<div>
						<p class="text-sm text-muted">Counted cash</p>
						<p class="text-3xl font-semibold tabular-nums">{money(counted)}</p>
					</div>
					<div class="flex flex-wrap items-end gap-3">
						<Select
							label="Counted by"
							bind:value={countedBy}
							options={['Teacher', ...teacher.students.map((s) => s.displayName)].map((name) => ({
								value: name,
								label: name
							}))}
							class="w-44"
						/>
						<Button
							type="submit"
							variant="primary"
							loading={teacher.busy}
							disabled={open.openOrders.length > 0}
						>
							Close shift
						</Button>
					</div>
				</div>
			</form>
		</Card>
	{:else}
		<Card title="The drawer is closed" description="Students cannot take orders until you open a new shift.">
			<div class="flex flex-wrap items-end gap-3">
				<Input label="Opening drawer" prefix="$" inputmode="decimal" bind:value={float} class="w-44" />
				<Button variant="primary" disabled={floatCents === null} loading={teacher.busy} onclick={openShift}>
					Open new shift
				</Button>
			</div>
		</Card>
	{/if}

	<Card title="Past Z-reports" padded={false}>
		<DataTable
			caption="Past shifts"
			empty="Closed shifts will be listed here."
			rows={teacher.shifts.history}
			rowKey={(shift) => shift.id}
			columns={[
				{ key: 'shift', label: 'Shift' },
				{ key: 'net', label: 'Net sales', align: 'right' },
				{ key: 'variance', label: 'Drawer' },
				{ key: 'view', label: 'View', align: 'right', hideLabel: true }
			]}
		>
			{#snippet cell(shift, key)}
				{#if key === 'shift'}
					<span class="font-medium">Shift {shift.number}</span>
					<span class="block text-sm text-muted">
						{shift.closedAt ? dateTime(shift.closedAt) : ''}{shift.countedBy ? `, ${shift.countedBy}` : ''}
					</span>
				{:else if key === 'net'}
					<span class="tabular-nums">{money(shift.report?.netSalesCents ?? 0)}</span>
				{:else if key === 'variance'}
					{const variance = $derived(shift.report?.varianceCents ?? null)}
					{#if variance === null}
						<Badge>Not counted</Badge>
					{:else}
						<Badge tone={variance === 0 ? 'brand' : 'warning'}>
							{varianceLabel(variance)}{variance === 0 ? '' : ` ${money(Math.abs(variance))}`}
						</Badge>
					{/if}
				{:else}
					<Button variant="ghost" aria-label={`View shift ${shift.number}`} onclick={() => (viewing = shift)}>View</Button>
				{/if}
			{/snippet}
		</DataTable>
	</Card>
</div>

<Modal
	open={viewing !== null}
	onclose={() => (viewing = null)}
	title={`Z-report for shift ${viewing?.number ?? ''}`}
	size="lg"
>
	{#if viewing}<ReportView shift={viewing} />{/if}
	{#snippet footer()}
		<Button onclick={() => (viewing = null)}>Close</Button>
		<Button variant="primary" onclick={() => viewing && print(viewing)}>
			<Printer class="size-4" />Print Z-report
		</Button>
	{/snippet}
</Modal>
