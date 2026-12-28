<script lang="ts" generics="Row">
	import type { Snippet } from 'svelte';

	interface Column {
		key: string;
		label: string;
		align?: 'left' | 'center' | 'right';
		/** Hides the header text but keeps it for screen readers. */
		hideLabel?: boolean;
	}

	let {
		columns,
		rows,
		rowKey,
		caption,
		empty = 'Nothing here yet.',
		cell
	}: {
		columns: Column[];
		rows: Row[];
		rowKey: (row: Row) => string;
		caption: string;
		empty?: string;
		cell: Snippet<[row: Row, key: string]>;
	} = $props();

	const align = { left: 'text-left', center: 'text-center', right: 'text-right' };
</script>

{#if rows.length === 0}
	<p class="px-5 py-10 text-center text-sm text-muted">{empty}</p>
{:else}
	<div class="overflow-x-auto">
		<table class="w-full border-collapse text-[0.9375rem]">
			<caption class="sr-only">{caption}</caption>
			<thead>
				<tr class="border-b border-border">
					{#each columns as column (column.key)}
						<th
							scope="col"
							class={['px-4 py-3 text-sm font-medium text-muted first:pl-5 last:pr-5', align[column.align ?? 'left']]}
						>
							<span class={column.hideLabel ? 'sr-only' : ''}>{column.label}</span>
						</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows as row (rowKey(row))}
					<tr class="border-b border-border-subtle last:border-0">
						{#each columns as column (column.key)}
							<td class={['px-4 py-2.5 first:pl-5 last:pr-5', align[column.align ?? 'left']]}>
								{@render cell(row, column.key)}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
