<script lang="ts">
	import Delete from '@lucide/svelte/icons/delete';

	let {
		onsubmit,
		error = '',
		disabled = false,
		label
	}: {
		/** Called with four digits. The pad clears itself when this resolves to false. */
		onsubmit: (pin: string) => Promise<boolean>;
		error?: string;
		disabled?: boolean;
		label: string;
	} = $props();

	let digits = $state('');
	let busy = $state(false);
	const locked = $derived(disabled || busy);
	const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

	async function press(key: string) {
		if (locked || digits.length >= 4) return;
		digits += key;
		if (digits.length < 4) return;
		busy = true;
		const accepted = await onsubmit(digits);
		busy = false;
		if (!accepted) digits = '';
	}

	function onkeydown(event: KeyboardEvent) {
		const target = event.target as HTMLElement | null;
		if (target?.closest('input, textarea, select') || event.metaKey || event.ctrlKey) return;
		if (/^\d$/.test(event.key)) {
			event.preventDefault();
			void press(event.key);
		} else if (event.key === 'Backspace') {
			digits = digits.slice(0, -1);
		}
	}

	const keyClass =
		'grid min-h-14 place-items-center rounded-2xl border border-border bg-surface text-xl font-semibold tabular-nums transition duration-150 ease-glide hover:bg-paper active:scale-[0.96] active:bg-field disabled:opacity-45';
</script>

<svelte:window {onkeydown} />

<div role="group" aria-label={label} class="mx-auto w-full max-w-72">
	<div class="flex justify-center gap-3.5 py-2" aria-label="{digits.length} of 4 digits entered" role="img">
		{#each [0, 1, 2, 3] as index (index)}
			<span
				class={[
					'size-3.5 rounded-full border transition duration-200 ease-glide',
					index < digits.length ? 'scale-110 border-brand bg-brand' : 'border-line bg-field'
				]}
			></span>
		{/each}
	</div>
	<p role="alert" class="min-h-6 text-center text-sm font-medium text-danger">{error}</p>
	<div class="mt-1 grid grid-cols-3 gap-2">
		{#each keys as key (key)}
			<button type="button" class={keyClass} disabled={locked} onclick={() => press(key)}>{key}</button>
		{/each}
		<span></span>
		<button type="button" class={keyClass} disabled={locked} onclick={() => press('0')}>0</button>
		<button
			type="button"
			class={keyClass}
			disabled={locked}
			aria-label="Delete last digit"
			onclick={() => (digits = digits.slice(0, -1))}
		>
			<Delete class="size-5" />
		</button>
	</div>
</div>
