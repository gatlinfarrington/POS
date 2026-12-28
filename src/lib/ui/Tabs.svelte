<script lang="ts">
	import { Tabs } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import type { Option } from './types.js';

	let {
		tabs,
		value,
		onchange,
		label,
		children
	}: {
		tabs: Option[];
		value: string;
		onchange: (value: string) => void;
		label: string;
		/** Rendered for the active tab only. */
		children: Snippet<[value: string]>;
	} = $props();
</script>

<Tabs.Root bind:value={() => value, onchange} class="min-w-0">
	<Tabs.List
		aria-label={label}
		class="flex gap-1 overflow-x-auto border-b border-border [scrollbar-width:none]"
	>
		{#each tabs as tab (tab.value)}
			<Tabs.Trigger
				value={tab.value}
				disabled={tab.disabled ?? false}
				class="relative min-h-12 px-4 text-[0.9375rem] font-medium whitespace-nowrap text-muted transition duration-200 ease-glide -outline-offset-2 hover:text-ink data-[state=active]:text-ink data-[state=active]:after:absolute data-[state=active]:after:inset-x-3 data-[state=active]:after:bottom-0 data-[state=active]:after:h-0.5 data-[state=active]:after:rounded-full data-[state=active]:after:bg-brand"
			>
				{tab.label}
			</Tabs.Trigger>
		{/each}
	</Tabs.List>
	{#each tabs as tab (tab.value)}
		<Tabs.Content value={tab.value} class="pt-6 outline-none">
			{#if tab.value === value}{@render children(tab.value)}{/if}
		</Tabs.Content>
	{/each}
</Tabs.Root>
