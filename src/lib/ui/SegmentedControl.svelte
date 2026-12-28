<script lang="ts">
	import type { Option } from './types.js';

	let {
		options,
		value,
		onchange,
		label,
		size = 'md'
	}: {
		options: Option[];
		value: string;
		onchange: (value: string) => void;
		label: string;
		size?: 'sm' | 'md';
	} = $props();
</script>

<div role="group" aria-label={label} class="inline-flex rounded-xl border border-border bg-field p-1">
	{#each options as option (option.value)}
		<button
			type="button"
			aria-pressed={option.value === value}
			disabled={option.disabled}
			onclick={() => onchange(option.value)}
			class={[
				'flex-1 rounded-lg px-3.5 font-semibold whitespace-nowrap transition duration-200 ease-glide active:scale-[0.98] disabled:opacity-45',
				size === 'sm' ? 'min-h-9 text-sm' : 'min-h-12 text-[0.9375rem]',
				option.value === value ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink'
			]}
		>
			{option.label}
		</button>
	{/each}
</div>
