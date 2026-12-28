<script lang="ts">
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import { api } from '#lib/client/api.js';
	import { Button, Modal, Tabs } from '#lib/ui/index.js';
	import MenuTab from './MenuTab.svelte';
	import RosterTab from './RosterTab.svelte';
	import ScenarioTab from './ScenarioTab.svelte';
	import ShiftTab from './ShiftTab.svelte';
	import { TeacherState, type TeacherData } from './teacher.svelte.js';

	let { data }: { data: TeacherData } = $props();

	// The console owns this data once loaded and refreshes the parts it changes.
	// svelte-ignore state_referenced_locally
	const teacher = new TeacherState(data);
	let tab = $state('roster');
	let confirming = $state(false);

	const reload: Record<string, () => Promise<void>> = {
		roster: teacher.reloadStudents,
		menu: teacher.reloadMenu,
		shift: teacher.reloadShifts,
		scenarios: teacher.reloadRuns
	};

	/** Students keep working while the console is open, so each tab loads fresh numbers. */
	function show(next: string) {
		tab = next;
		void reload[next]?.().catch(() => undefined);
	}

	async function reset() {
		const done = await teacher.act(async () => {
			await api.resetPeriod();
			await teacher.reloadShifts();
		}, 'Ready for the next period');
		if (done) confirming = false;
	}
</script>

<header class="mb-6 flex flex-wrap items-end justify-between gap-4">
	<div class="min-w-0">
		<h1 class="editorial text-4xl sm:text-5xl">{teacher.classroom.name}</h1>
		<p class="mt-2 text-muted">
			Class code <strong class="font-semibold text-ink">{teacher.classroom.code}</strong>, using the
			{teacher.classroom.menuName} menu
		</p>
	</div>
	<Button variant="ink" onclick={() => (confirming = true)}>
		<RotateCcw class="size-4" />Reset for Next Period
	</Button>
</header>

<Tabs
	label="Teacher console"
	value={tab}
	onchange={show}
	tabs={[
		{ value: 'roster', label: 'Classroom' },
		{ value: 'menu', label: 'Menu' },
		{ value: 'shift', label: 'Shift closeout' },
		{ value: 'scenarios', label: 'Scenarios' }
	]}
>
	{#snippet children(value)}
		{#if value === 'roster'}<RosterTab {teacher} />
		{:else if value === 'menu'}<MenuTab {teacher} />
		{:else if value === 'shift'}<ShiftTab {teacher} />
		{:else}<ScenarioTab {teacher} />{/if}
	{/snippet}
</Tabs>

<Modal
	open={confirming}
	onclose={() => (confirming = false)}
	title="Reset for the next period?"
	size="sm"
>
	<p class="text-muted">
		This discards every open check, clears the kitchen queue and opens a fresh drawer. Scenarios in
		progress are not graded.
	</p>
	<p class="mt-3 text-muted">
		Your menu, roster, gradebook and past Z-reports stay. If this shift had sales, its report is
		saved without a drawer count.
	</p>
	<div class="mt-6 flex justify-end gap-2">
		<Button onclick={() => (confirming = false)}>Cancel</Button>
		<Button variant="danger" loading={teacher.busy} onclick={reset}>Reset period</Button>
	</div>
</Modal>
