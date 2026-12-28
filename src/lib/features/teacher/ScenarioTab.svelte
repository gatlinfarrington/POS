<script lang="ts">
	import Download from '@lucide/svelte/icons/download';
	import Printer from '@lucide/svelte/icons/printer';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import type { ScenarioRun } from '#lib/contracts/index.js';
	import { summarizeMastery } from '#lib/domain/grading.js';
	import { Badge, Button, Card, DataTable, Modal } from '#lib/ui/index.js';
	import { printer } from '../print/printer.svelte.js';
	import CriteriaList from '../shared/CriteriaList.svelte';
	import { dateTime } from '../shared/format.js';
	import type { TeacherState } from './teacher.svelte.js';

	let { teacher }: { teacher: TeacherState } = $props();

	let viewing = $state.raw<ScenarioRun | null>(null);

	const mastery = $derived(
		summarizeMastery(
			teacher.students.map((student) => student.displayName),
			teacher.runs.flatMap((run) =>
				run.result ? [{ ...run, score: run.result.score, passed: run.result.passed }] : []
			)
		)
	);

	const printSummary = () =>
		printer.print({
			kind: 'mastery',
			runs: teacher.runs,
			scenarios: teacher.scenarios,
			students: teacher.students,
			classroom: teacher.classroom
		});
</script>

<div class="grid gap-5">
	<Card
		title="Mastery"
		description="Best attempt per student. Passing takes 80% and no missed allergies."
		padded={false}
	>
		{#snippet actions()}
			<Button variant="ghost" disabled={teacher.busy} onclick={() => teacher.act(teacher.reloadRuns)}>
				<RefreshCw class="size-4" />Refresh
			</Button>
			<Button onclick={printSummary}><Printer class="size-4" />Print summary</Button>
			<Button href="/api/gradebook/export.csv" download=""><Download class="size-4" />Export CSV</Button>
		{/snippet}
		<DataTable
			caption="Mastery by student and scenario"
			empty="Add students to see their progress."
			rows={mastery}
			rowKey={(row) => row.studentName}
			columns={[
				{ key: 'student', label: 'Student' },
				...teacher.scenarios.map((scenario) => ({ key: scenario.id, label: scenario.title }))
			]}
		>
			{#snippet cell(row, key)}
				{#if key === 'student'}
					<span class="font-medium whitespace-nowrap">{row.studentName}</span>
				{:else}
					{const result = $derived(row.cells[key])}
					{#if result}
						<Badge tone={result.passed ? 'brand' : 'warning'}>
							{result.passed ? 'Pass' : 'Not yet'} {result.bestScore}%
						</Badge>
					{:else}
						<span class="text-sm text-muted">Not started</span>
					{/if}
				{/if}
			{/snippet}
		</DataTable>
	</Card>

	<Card title="Attempts" padded={false}>
		<DataTable
			caption="Graded attempts, newest first"
			empty="Attempts appear here when students submit a scenario from the register."
			rows={teacher.runs}
			rowKey={(run) => run.id}
			columns={[
				{ key: 'student', label: 'Student' },
				{ key: 'scenario', label: 'Scenario' },
				{ key: 'result', label: 'Result' },
				{ key: 'view', label: 'View', align: 'right', hideLabel: true }
			]}
		>
			{#snippet cell(run, key)}
				{#if key === 'student'}
					<span class="font-medium whitespace-nowrap">{run.studentName}</span>
				{:else if key === 'scenario'}
					{run.scenarioTitle}
					<span class="block text-sm text-muted">{run.gradedAt ? dateTime(run.gradedAt) : ''}</span>
				{:else if key === 'result'}
					<Badge tone={run.result?.passed ? 'brand' : 'warning'}>
						{run.result?.passed ? 'Pass' : 'Not yet'} {run.result?.score ?? 0}%
					</Badge>
				{:else}
					<Button
						variant="ghost"
						aria-label={`View ${run.studentName}'s rubric for ${run.scenarioTitle}`}
						onclick={() => (viewing = run)}
					>
						Rubric
					</Button>
				{/if}
			{/snippet}
		</DataTable>
	</Card>

	<Card title="Scenario library" padded={false}>
		<ul class="divide-y divide-border-subtle">
			{#each teacher.scenarios as scenario (scenario.id)}
				<li class="flex flex-wrap items-start justify-between gap-x-8 gap-y-2 px-5 py-4">
					<div class="min-w-0 flex-1 basis-80">
						<h3 class="font-medium">{scenario.title}</h3>
						<p class="mt-1 max-w-prose text-sm text-muted">{scenario.brief}</p>
						{#if scenario.unavailableReason}
							<p class="mt-1 text-sm font-medium text-warning">Not available now. {scenario.unavailableReason}</p>
						{/if}
					</div>
					<div class="flex flex-wrap gap-1.5">
						<Badge>{scenario.level}</Badge>
						{#each scenario.standards as standard (standard)}<Badge tone="brand">{standard}</Badge>{/each}
					</div>
				</li>
			{/each}
		</ul>
	</Card>
</div>

<Modal
	open={viewing !== null}
	onclose={() => (viewing = null)}
	title={viewing?.scenarioTitle ?? ''}
	description={viewing ? `${viewing.studentName}, ${viewing.result?.score ?? 0}%` : ''}
>
	{#if viewing?.result}<CriteriaList result={viewing.result} />{/if}
	{#snippet footer()}
		<Button onclick={() => (viewing = null)}>Close</Button>
		<Button
			variant="primary"
			onclick={() => viewing && printer.print({ kind: 'rubric', run: viewing, classroom: teacher.classroom })}
		>
			<Printer class="size-4" />Print rubric
		</Button>
	{/snippet}
</Modal>
