<script lang="ts">
	import type { Classroom, Scenario, ScenarioRun, Student } from '#lib/contracts/index.js';
	import { summarizeMastery } from '#lib/domain/grading.js';

	let {
		runs,
		scenarios,
		students,
		classroom
	}: { runs: ScenarioRun[]; scenarios: Scenario[]; students: Student[]; classroom: Classroom } =
		$props();

	const rows = $derived(
		summarizeMastery(
			students.map((student) => student.displayName),
			runs.flatMap((run) =>
				run.result ? [{ ...run, score: run.result.score, passed: run.result.passed }] : []
			)
		)
	);
</script>

<div class="big">Competency mastery summary</div>
<p>{classroom.name}. Best attempt per scenario. Passing needs 80% and every required criterion.</p>
<table>
	<thead>
		<tr>
			<th>Student</th>
			{#each scenarios as scenario (scenario.id)}
				<th>{scenario.title}<br />{scenario.standards.join(', ')}</th>
			{/each}
		</tr>
	</thead>
	<tbody>
		{#each rows as row (row.studentName)}
			<tr>
				<td>{row.studentName}</td>
				{#each scenarios as scenario (scenario.id)}
					{const cell = $derived(row.cells[scenario.id])}
					<td>{cell ? `${cell.passed ? 'Pass' : 'Not yet'}, ${cell.bestScore}%` : 'Not started'}</td>
				{/each}
			</tr>
		{/each}
	</tbody>
</table>
