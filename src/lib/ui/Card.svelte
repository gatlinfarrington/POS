<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';

	type Props = {
		title?: string;
		description?: string;
		actions?: Snippet;
		padded?: boolean;
		children: Snippet;
	} & Omit<HTMLAttributes<HTMLElement>, 'title'>;

	let {
		title,
		description,
		actions,
		padded = true,
		class: className = '',
		children,
		...rest
	}: Props = $props();
</script>

<section class={['rounded-2xl border border-border bg-surface', className]} {...rest}>
	{#if title}
		<header
			class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border-subtle px-5 py-4"
		>
			<div class="min-w-0 max-w-prose">
				<h2 class="text-base font-semibold">{title}</h2>
				{#if description}<p class="mt-0.5 text-sm text-muted">{description}</p>{/if}
			</div>
			{#if actions}<div class="flex flex-wrap gap-2">{@render actions()}</div>{/if}
		</header>
	{/if}
	<div class={padded ? 'p-5' : ''}>{@render children()}</div>
</section>
