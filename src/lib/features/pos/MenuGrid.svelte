<script lang="ts">
	import type { Menu, MenuItem } from '#lib/contracts/index.js';
	import { Badge } from '#lib/ui/index.js';
	import { money } from '../shared/format.js';

	let {
		menu,
		disabled = false,
		onpick
	}: { menu: Menu; disabled?: boolean; onpick: (item: MenuItem) => void } = $props();

	let selected = $state('');
	const category = $derived(menu.categories.find((c) => c.id === selected) ?? menu.categories[0]);
</script>

<div class="flex min-h-0 min-w-0 flex-1 flex-col">
	<div
		role="group"
		aria-label="Menu categories"
		class="flex shrink-0 gap-2 overflow-x-auto px-4 pt-4 pb-3 [scrollbar-width:none]"
	>
		{#each menu.categories as option (option.id)}
			<button
				type="button"
				aria-pressed={option.id === category?.id}
				onclick={() => (selected = option.id)}
				class={[
					'min-h-12 rounded-full border px-5 font-semibold whitespace-nowrap transition duration-200 ease-glide active:scale-[0.98]',
					option.id === category?.id
						? 'border-ink bg-ink text-on-brand'
						: 'border-border bg-surface text-muted hover:border-line hover:text-ink'
				]}
			>
				{option.name}
			</button>
		{/each}
	</div>
	<div class="min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-4">
		<div class="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-4">
			{#each category?.items ?? [] as item (item.id)}
				<button
					type="button"
					disabled={disabled || item.is86}
					onclick={() => onpick(item)}
					class={[
						'flex min-h-28 flex-col justify-between rounded-2xl border p-4 text-left transition duration-150 ease-glide',
						item.is86
							? 'border-dashed border-line bg-field text-muted'
							: 'border-border bg-surface hover:border-brand hover:shadow-soft active:scale-[0.97] active:bg-brand-soft disabled:opacity-50'
					]}
				>
					<span class={['leading-snug font-semibold', item.is86 && 'line-through']}>{item.name}</span>
					<span class="flex w-full items-center justify-between gap-2">
						<span class="text-muted tabular-nums">{money(item.priceCents)}</span>
						{#if item.is86}<Badge tone="danger">86'd</Badge>{/if}
					</span>
				</button>
			{:else}
				<p class="col-span-full py-10 text-center text-muted">This category has no items yet.</p>
			{/each}
		</div>
	</div>
</div>
