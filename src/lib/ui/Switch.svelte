<script lang="ts">
	import { Switch } from 'bits-ui';

	let {
		checked,
		label,
		disabled = false,
		onchange
	}: {
		checked: boolean;
		label: string;
		disabled?: boolean;
		onchange: (checked: boolean) => void;
	} = $props();
</script>

<Switch.Root
	bind:checked={() => checked, onchange}
	{disabled}
	aria-label={label}
	class="group inline-flex h-12 w-14 shrink-0 cursor-pointer items-center justify-center disabled:opacity-45"
>
	<span
		class="flex h-7 w-12 items-center rounded-full bg-line p-0.5 transition duration-200 ease-glide group-data-[state=checked]:bg-brand"
	>
		<Switch.Thumb
			class="size-6 rounded-full bg-surface shadow-soft transition duration-200 ease-glide data-[state=checked]:translate-x-5"
		/>
	</span>
</Switch.Root>
