<script lang="ts">
	import { twMerge } from 'tailwind-merge';
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

	type Props = {
		variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'ink';
		size?: 'sm' | 'md' | 'lg';
		/** Renders a link instead of a button. */
		href?: string;
		loading?: boolean;
		block?: boolean;
		class?: string;
		children: Snippet;
	} & Omit<HTMLButtonAttributes, 'size' | 'class'> &
		Pick<HTMLAnchorAttributes, 'target' | 'rel' | 'download'>;

	let {
		variant = 'secondary',
		size = 'md',
		href,
		loading = false,
		block = false,
		disabled,
		type = 'button',
		class: className = '',
		target,
		rel,
		download,
		children,
		...rest
	}: Props = $props();

	const variants = {
		primary: 'bg-brand text-on-brand hover:bg-brand-hover border-transparent',
		secondary: 'bg-surface text-ink border-border hover:border-line hover:bg-paper',
		ghost: 'bg-transparent text-muted border-transparent hover:bg-field hover:text-ink',
		danger: 'bg-danger text-on-brand hover:bg-danger-hover border-transparent',
		ink: 'bg-ink text-on-brand hover:bg-ink-hover border-transparent'
	};
	const sizes = {
		sm: 'min-h-10 px-3.5 text-sm rounded-lg gap-1.5',
		md: 'min-h-12 px-5 text-[0.9375rem] rounded-xl gap-2',
		lg: 'min-h-14 px-7 text-base rounded-2xl gap-2.5'
	};
	/** Callers can override any default, such as padding or display. */
	const classes = $derived(twMerge([
		'inline-flex items-center justify-center border font-semibold select-none',
		'transition duration-200 ease-glide active:scale-[0.98]',
		'disabled:pointer-events-none disabled:opacity-45',
		variants[variant],
		sizes[size],
		block && 'w-full',
		className
	]));
</script>

{#if href}
	<a {href} {target} {rel} {download} class={classes}>{@render children()}</a>
{:else}
	<button {type} disabled={disabled || loading} aria-busy={loading} class={classes} {...rest}>
		{@render children()}
	</button>
{/if}
