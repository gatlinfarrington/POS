<script lang="ts">
	import type { Classroom, ScenarioRun } from '#lib/contracts/index.js';
	import { dateTime } from '../shared/format.js';

	let { run, classroom }: { run: ScenarioRun; classroom: Classroom } = $props();
	const result = $derived(run.result!);
</script>

<div class="row">
	<div>
		<div class="big">{run.scenarioTitle}</div>
		<div>{classroom.name}</div>
	</div>
	<div>
		<div class="big">{result.passed ? 'PASS' : 'NOT YET'}, {result.score}%</div>
		<div>{run.gradedAt ? dateTime(run.gradedAt) : ''}</div>
	</div>
</div>
<p><strong>Student:</strong> {run.studentName}</p>
<table>
	<thead>
		<tr><th>Criterion</th><th>Standard</th><th>Expected</th><th>Student's work</th><th>Points</th></tr>
	</thead>
	<tbody>
		{#each result.criteria as criterion (criterion.key)}
			<tr>
				<td>{criterion.label}{criterion.critical ? ' (required to pass)' : ''}</td>
				<td>{criterion.standard}</td>
				<td>{criterion.expected}</td>
				<td>{criterion.actual}</td>
				<td>{criterion.passed ? criterion.points : 0}/{criterion.points}</td>
			</tr>
		{/each}
	</tbody>
</table>
<p>Teacher signature: ______________________________</p>
