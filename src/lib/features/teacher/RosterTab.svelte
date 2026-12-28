<script lang="ts">
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import { api } from '#lib/client/api.js';
	import type { Student } from '#lib/contracts/index.js';
	import { parseDollars } from '#lib/domain/money.js';
	import type { CashMode } from '#lib/domain/order.js';
	import { Button, Card, DataTable, Input, Modal, SegmentedControl } from '#lib/ui/index.js';
	import type { TeacherState } from './teacher.svelte.js';

	let { teacher }: { teacher: TeacherState } = $props();

	const toDollars = (cents: number) => (cents / 100).toFixed(2);

	// These start from the saved settings and are only written back when the teacher saves.
	// svelte-ignore state_referenced_locally
	let settings = $state({
		name: teacher.classroom.name,
		code: teacher.classroom.code,
		tax: String(teacher.classroom.taxRateBps / 100),
		float: toDollars(teacher.classroom.defaultFloatCents)
	});
	let form = $state<{ student: Student | null; displayName: string; pin: string } | null>(null);
	let removing = $state.raw<Student | null>(null);

	const taxBps = $derived(parseDollars(settings.tax));
	const floatCents = $derived(parseDollars(settings.float));

	const setCashMode = (cashMode: string) =>
		teacher.act(
			async () => {
				teacher.classroom = await api.updateClassroom({ cashMode: cashMode as CashMode });
			},
			cashMode === 'test' ? 'Students now work out change themselves' : 'The register now shows change due'
		);

	function saveSettings(event: SubmitEvent) {
		event.preventDefault();
		if (taxBps === null || floatCents === null) return;
		void teacher.act(async () => {
			teacher.classroom = await api.updateClassroom({
				name: settings.name,
				code: settings.code,
				taxRateBps: taxBps,
				defaultFloatCents: floatCents
			});
			settings.code = teacher.classroom.code;
		}, 'Classroom settings saved');
	}

	async function saveStudent(event: SubmitEvent) {
		event.preventDefault();
		if (!form) return;
		const { student, displayName, pin } = form;
		const saved = await teacher.act(async () => {
			if (student) await api.updateStudent(student.id, { displayName, pin });
			else await api.addStudent({ displayName, ...(pin ? { pin } : {}) });
			await teacher.reloadStudents();
		}, student ? 'Student updated' : `${displayName} added`);
		if (saved) form = null;
	}

	async function removeStudent() {
		const student = removing;
		if (!student) return;
		const removed = await teacher.act(async () => {
			await api.removeStudent(student.id);
			await teacher.reloadStudents();
		}, `${student.displayName} removed`);
		if (removed) removing = null;
	}
</script>

<div class="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
	<Card title="Student servers" description="First names or initials only. Never enter emails, ID numbers or full names." padded={false}>
		{#snippet actions()}
			<Button variant="primary" onclick={() => (form = { student: null, displayName: '', pin: '' })}>
				<UserPlus class="size-4" />Add student
			</Button>
		{/snippet}
		<DataTable
			caption="Student roster"
			empty="Add your first student to give them a PIN."
			rows={teacher.students}
			rowKey={(student) => student.id}
			columns={[
				{ key: 'name', label: 'Display name' },
				{ key: 'pin', label: 'PIN' },
				{ key: 'actions', label: 'Actions', align: 'right', hideLabel: true }
			]}
		>
			{#snippet cell(student, key)}
				{#if key === 'name'}
					<span class="font-medium">{student.displayName}</span>
				{:else if key === 'pin'}
					<span class="font-semibold tracking-widest tabular-nums">{student.pin}</span>
				{:else}
					<span class="inline-flex">
						<Button
							variant="ghost"
							class="px-3.5"
							aria-label={`Edit ${student.displayName}`}
							onclick={() => (form = { student, displayName: student.displayName, pin: student.pin })}
						>
							<Pencil class="size-4" />
						</Button>
						<Button
							variant="ghost"
							class="px-3.5"
							aria-label={`Remove ${student.displayName}`}
							onclick={() => (removing = student)}
						>
							<Trash2 class="size-4" />
						</Button>
					</span>
				{/if}
			{/snippet}
		</DataTable>
	</Card>

	<div class="grid gap-5">
		<Card title="Cash change">
			<SegmentedControl
				label="Cash change mode"
				options={[
					{ value: 'practice', label: 'Practice' },
					{ value: 'test', label: 'Test' }
				]}
				value={teacher.classroom.cashMode}
				onchange={setCashMode}
			/>
			<p class="mt-3 text-sm text-muted">
				{teacher.classroom.cashMode === 'test'
					? 'The register hides the change due. Students enter what they are handing back, and every answer is recorded.'
					: 'The register shows the change due and which bills and coins to count back.'}
				Graded scenarios always use test mode.
			</p>
		</Card>
		<Card title="Classroom">
			<form class="grid gap-4" onsubmit={saveSettings}>
				<Input label="Classroom name" bind:value={settings.name} maxlength={60} required />
				<Input
					label="Class code"
					hint="Students type this to join from another device."
					bind:value={settings.code}
					maxlength={12}
					autocapitalize="characters"
					autocomplete="off"
					required
				/>
				<div class="grid grid-cols-2 gap-3">
					<Input
						label="Tax rate"
						suffix="%"
						inputmode="decimal"
						bind:value={settings.tax}
						error={taxBps === null || taxBps > 2000 ? 'Use 0 to 20' : ''}
					/>
					<Input
						label="Opening drawer"
						prefix="$"
						inputmode="decimal"
						bind:value={settings.float}
						error={floatCents === null ? 'Use dollars' : ''}
					/>
				</div>
				<Button type="submit" variant="primary" loading={teacher.busy}>Save classroom</Button>
			</form>
		</Card>
	</div>
</div>

<Modal
	open={form !== null}
	onclose={() => (form = null)}
	title={form?.student ? 'Edit student' : 'Add a student'}
	size="sm"
>
	{#if form}
		<form class="grid gap-4" onsubmit={saveStudent}>
			<Input
				label="Display name"
				hint="First name or initials, 16 characters at most."
				bind:value={form.displayName}
				maxlength={16}
				autocomplete="off"
				required
			/>
			<Input
				label="Server PIN"
				hint={form.student ? 'Changing it signs the student out.' : 'Leave blank to pick one automatically.'}
				bind:value={form.pin}
				inputmode="numeric"
				pattern={'\\d{4}'}
				maxlength={4}
				autocomplete="off"
				required={form.student !== null}
			/>
			<Button type="submit" variant="primary" loading={teacher.busy}>
				{form.student ? 'Save student' : 'Add student'}
			</Button>
		</form>
	{/if}
</Modal>

<Modal
	open={removing !== null}
	onclose={() => (removing = null)}
	title={`Remove ${removing?.displayName ?? ''}?`}
	description="Their PIN stops working. Their graded scenarios stay in the gradebook."
	size="sm"
>
	<div class="flex justify-end gap-2">
		<Button onclick={() => (removing = null)}>Cancel</Button>
		<Button variant="danger" loading={teacher.busy} onclick={removeStudent}>Remove student</Button>
	</div>
</Modal>
