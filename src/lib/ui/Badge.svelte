<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Tone } from './types.js';

	let {
		tone = 'neutral',
		solid = false,
		class: className = '',
		children
	}: { tone?: Tone; solid?: boolean; class?: string; children: Snippet } = $props();

	const soft = {
		neutral: 'bg-field text-muted border-border',
		brand: 'bg-brand-soft text-brand border-brand-border',
		warning: 'bg-warning-soft text-warning border-warning-border',
		danger: 'bg-danger-soft text-danger border-danger-border',
		ink: 'bg-surface text-ink border-line'
	};
	const filled = {
		neutral: 'bg-muted text-on-brand border-transparent',
		brand: 'bg-brand text-on-brand border-transparent',
		warning: 'bg-warning text-on-brand border-transparent',
		danger: 'bg-danger text-on-brand border-transparent',
		ink: 'bg-ink text-on-brand border-transparent'
	};
</script>

<span
	class={[
		'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
		(solid ? filled : soft)[tone],
		className
	]}
>
	{@render children()}
</span>
