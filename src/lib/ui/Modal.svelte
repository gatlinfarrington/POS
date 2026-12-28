<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { Dialog } from 'bits-ui';
	import type { Snippet } from 'svelte';

	let {
		open,
		onclose,
		title,
		description,
		size = 'md',
		placement = 'center',
		dismissible = true,
		children,
		footer
	}: {
		open: boolean;
		onclose: () => void;
		title: string;
		description?: string;
		size?: 'sm' | 'md' | 'lg';
		/** `right` turns the modal into a full-height side drawer. */
		placement?: 'center' | 'right';
		/** Set to false when the person has to choose one of the actions. */
		dismissible?: boolean;
		children: Snippet;
		footer?: Snippet;
	} = $props();

	const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-3xl' };
</script>

<Dialog.Root
	bind:open={() => open, (next) => { if (!next && dismissible) onclose(); }}
>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 animate-fade-in bg-ink/35 backdrop-blur-[2px]" />
		<Dialog.Content
			escapeKeydownBehavior={dismissible ? 'close' : 'ignore'}
			interactOutsideBehavior={dismissible ? 'close' : 'ignore'}
			class={[
				'fixed z-50 flex animate-pop-in flex-col border border-border bg-surface shadow-lifted outline-none',
				placement === 'right'
					? 'inset-y-0 right-0 w-full max-w-md sm:rounded-l-3xl'
					: 'inset-x-3 bottom-3 mx-auto max-h-[calc(100dvh-1.5rem)] rounded-3xl sm:inset-y-0 sm:my-auto sm:h-fit',
				placement === 'center' && widths[size]
			]}
		>
			<header class="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
				<div class="min-w-0 pt-1.5">
					<Dialog.Title class="text-lg leading-snug font-semibold">{title}</Dialog.Title>
					{#if description}
						<Dialog.Description class="mt-1 text-sm text-muted">{description}</Dialog.Description>
					{/if}
				</div>
				{#if dismissible}
					<Dialog.Close
						aria-label="Close"
						class="-mr-2 grid size-12 shrink-0 place-items-center rounded-full text-muted transition duration-200 ease-glide hover:bg-field hover:text-ink"
					>
						<X class="size-5" />
					</Dialog.Close>
				{/if}
			</header>
			<div class="min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-6">{@render children()}</div>
			{#if footer}
				<footer class="flex flex-wrap justify-end gap-2 border-t border-border-subtle px-6 py-4">
					{@render footer()}
				</footer>
			{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
