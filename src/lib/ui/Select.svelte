<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import type { HTMLSelectAttributes } from 'svelte/elements';
	import type { Option } from './types.js';

	type Props = {
		label: string;
		hideLabel?: boolean;
		options: Option[];
		value?: string;
	} & Omit<HTMLSelectAttributes, 'value'>;

	/** A native select on purpose: iPads and Chromebooks give it a large, familiar touch picker. */
	let {
		label,
		hideLabel = false,
		options,
		value = $bindable(''),
		class: className = '',
		...rest
	}: Props = $props();

	const id = $props.id();
</script>

<div class={['min-w-0', className]}>
	<label for={id} class={hideLabel ? 'sr-only' : 'mb-1.5 block text-sm font-medium'}>{label}</label>
	<div class="relative">
		<select
			{id}
			bind:value
			class="min-h-12 w-full appearance-none rounded-xl border border-border bg-field py-2 pr-10 pl-3.5 text-base transition duration-200 ease-glide hover:border-line focus:border-brand focus:bg-surface"
			{...rest}
		>
			{#each options as option (option.value)}
				<option value={option.value} disabled={option.disabled}>{option.label}</option>
			{/each}
		</select>
		<ChevronDown
			class="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted"
			aria-hidden="true"
		/>
	</div>
</div>
