<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import type { Snippet } from 'svelte';

	let {
		classroomName,
		status,
		children
	}: {
		classroomName: string;
		status: 'connecting' | 'live' | 'offline';
		children: Snippet;
	} = $props();
</script>

<header class="flex h-16 shrink-0 items-center gap-2 border-b border-border bg-surface px-2 sm:px-3">
	<a
		href="/"
		class="flex min-h-12 min-w-0 shrink items-center rounded-xl px-2 transition duration-200 ease-glide hover:bg-field"
	>
		<span class="min-w-0">
			<span class="block max-w-28 truncate text-sm leading-tight font-semibold lg:max-w-64">
				{classroomName}
			</span>
			<span class="flex items-center gap-1 text-xs whitespace-nowrap text-muted">
				<ArrowLeft class="size-3" aria-hidden="true" />Back to demo
			</span>
		</span>
	</a>
	{#if status === 'offline'}
		<span role="status" class="rounded-full bg-danger px-2.5 py-1 text-xs font-semibold text-on-brand">
			Reconnecting
		</span>
	{/if}
	{@render children()}
</header>
