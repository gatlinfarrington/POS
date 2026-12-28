<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	type Props = {
		label: string;
		hideLabel?: boolean;
		hint?: string;
		error?: string;
		/** Short text inside the field, such as a currency symbol. */
		prefix?: string;
		suffix?: string;
		value?: string;
	} & Omit<HTMLInputAttributes, 'value' | 'prefix'>;

	let {
		label,
		hideLabel = false,
		hint,
		error,
		prefix,
		suffix,
		value = $bindable(''),
		class: className = '',
		...rest
	}: Props = $props();

	const id = $props.id();
</script>

<div class={['min-w-0', className]}>
	<label for={id} class={hideLabel ? 'sr-only' : 'mb-1.5 block text-sm font-medium'}>{label}</label>
	<div
		class={[
			'flex min-h-12 items-center rounded-xl border bg-field px-3.5 transition duration-200 ease-glide',
			'focus-within:border-brand focus-within:bg-surface focus-within:ring-2 focus-within:ring-brand-border',
			error ? 'border-danger' : 'border-border'
		]}
	>
		{#if prefix}<span class="pr-1 text-muted">{prefix}</span>{/if}
		<input
			{id}
			bind:value
			aria-invalid={error ? true : undefined}
			aria-describedby={error || hint ? `${id}-help` : undefined}
			class="min-w-0 flex-1 self-stretch bg-transparent text-base outline-none placeholder:text-muted"
			{...rest}
		/>
		{#if suffix}<span class="pl-1 text-muted">{suffix}</span>{/if}
	</div>
	{#if error || hint}
		<p id="{id}-help" class={['mt-1.5 text-sm', error ? 'text-danger' : 'text-muted']}>
			{error || hint}
		</p>
	{/if}
</div>
