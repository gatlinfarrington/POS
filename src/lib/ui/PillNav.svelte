<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		brand,
		brandHref = '/',
		links,
		currentPath = '',
		actions
	}: {
		brand: Snippet;
		brandHref?: string;
		links: { href: string; label: string }[];
		currentPath?: string;
		actions?: Snippet;
	} = $props();
</script>

<div class="pointer-events-none sticky top-3 z-40 flex justify-center px-3 sm:top-4">
	<nav
		aria-label="Main"
		class="pointer-events-auto flex max-w-full items-center gap-1 rounded-full border border-border bg-surface/95 p-1.5 pl-4 shadow-soft backdrop-blur"
	>
		<a href={brandHref} class="mr-2 flex min-h-11 items-center gap-2 font-semibold">{@render brand()}</a>
		<div class="hidden items-center sm:flex">
			{#each links as link (link.href)}
				<a
					href={link.href}
					aria-current={link.href === currentPath ? 'page' : undefined}
					class="flex min-h-11 items-center rounded-full px-3.5 text-sm font-medium text-muted transition duration-200 ease-glide hover:bg-field hover:text-ink aria-[current=page]:bg-field aria-[current=page]:text-ink"
				>
					{link.label}
				</a>
			{/each}
		</div>
		{#if actions}<div class="ml-1 flex items-center gap-1">{@render actions()}</div>{/if}
	</nav>
</div>
