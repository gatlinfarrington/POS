<script lang="ts" module>
	import type { MenuItem, OrderLine } from '#lib/contracts/index.js';

	/** `line` is set when editing something already on the check. */
	export interface ItemEdit {
		item: MenuItem;
		line: OrderLine | null;
		seat: number;
	}
</script>

<script lang="ts">
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { ModifierGroup } from '#lib/contracts/index.js';
	import { ALLERGENS, type Allergen } from '#lib/domain/order.js';
	import { Button, Input, Modal } from '#lib/ui/index.js';
	import { allergenLabel, money, seatLabel } from '../shared/format.js';
	import type { LineDraft } from './pos.svelte.js';

	let {
		edit,
		partySize,
		busy,
		onclose,
		onsave,
		onremove
	}: {
		edit: ItemEdit;
		/** 0 for counter orders, which have no seats. */
		partySize: number;
		busy: boolean;
		onclose: () => void;
		onsave: (draft: LineDraft) => void;
		onremove: () => void;
	} = $props();

	// The modal is remounted for each item, so starting values are read once on purpose.
	// svelte-ignore state_referenced_locally
	const { item, line, seat: startSeat } = edit;
	let optionIds = $state(line?.modifiers.map((m) => m.optionId) ?? []);
	let allergies: Allergen[] = $state(line?.allergies ?? []);
	let note = $state(line?.note ?? '');
	let qty = $state(line?.qty ?? 1);
	let seat = $state(line?.seat ?? startSeat);

	const options = item.groups.flatMap((group) => group.options);
	const missing = $derived(
		item.groups.filter((g) => g.required && !g.options.some((o) => optionIds.includes(o.id)))
	);
	const total = $derived(
		(item.priceCents +
			options.filter((o) => optionIds.includes(o.id)).reduce((sum, o) => sum + o.priceCents, 0)) *
			qty
	);
	const conflicts = $derived(allergies.filter((allergen) => item.contains.includes(allergen)));

	function toggleOption(group: ModifierGroup, id: string) {
		const groupIds = group.options.map((option) => option.id);
		const chosen = optionIds.filter((option) => groupIds.includes(option));
		const others = optionIds.filter((option) => !groupIds.includes(option));
		if (chosen.includes(id)) {
			optionIds = group.required && chosen.length === 1 ? optionIds : optionIds.filter((o) => o !== id);
		} else if (group.maxSelect === 1) {
			optionIds = [...others, id];
		} else if (chosen.length < group.maxSelect) {
			optionIds = [...optionIds, id];
		}
	}

	const toggleAllergy = (allergen: Allergen) =>
		(allergies = allergies.includes(allergen)
			? allergies.filter((a) => a !== allergen)
			: [...allergies, allergen]);

	const choice = (active: boolean) => [
		'flex min-h-12 items-center justify-between gap-2 rounded-xl border px-4 py-2 text-left font-medium transition duration-150 ease-glide active:scale-[0.98]',
		active
			? 'border-brand bg-brand-soft text-brand ring-1 ring-brand'
			: 'border-border bg-surface hover:border-line'
	];
</script>

<Modal open {onclose} title={item.name} size="lg">
	<div class="grid gap-6">
		{#each item.groups as group (group.id)}
			<fieldset>
				<legend class="mb-2 flex items-baseline gap-2">
					<span class="font-semibold">{group.name}</span>
					<span class={['text-sm', missing.includes(group) ? 'font-semibold text-warning' : 'text-muted']}>
						{group.required ? 'Required' : 'Optional'}
					</span>
				</legend>
				<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
					{#each group.options as option (option.id)}
						{const active = $derived(optionIds.includes(option.id))}
						<button
							type="button"
							aria-pressed={active}
							onclick={() => toggleOption(group, option.id)}
							class={choice(active)}
						>
							{option.name}
							{#if option.priceCents > 0}
								<span class="text-sm tabular-nums opacity-75">+{money(option.priceCents)}</span>
							{/if}
						</button>
					{/each}
				</div>
			</fieldset>
		{/each}

		<fieldset>
			<legend class="mb-2 flex items-center gap-2 font-semibold text-danger">
				<TriangleAlert class="size-4" aria-hidden="true" />Allergy alert
			</legend>
			<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
				{#each ALLERGENS as allergen (allergen)}
					{const active = $derived(allergies.includes(allergen))}
					<button
						type="button"
						aria-pressed={active}
						onclick={() => toggleAllergy(allergen)}
						class={[
							'min-h-12 rounded-xl border px-4 font-bold transition duration-150 ease-glide active:scale-[0.98]',
							active
								? 'border-danger bg-danger text-on-brand'
								: 'border-danger-border bg-surface text-danger hover:bg-danger-soft'
						]}
					>
						{allergenLabel[allergen]}
					</button>
				{/each}
			</div>
			{#if conflicts.length}
				<p role="alert" class="mt-2 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
					This dish normally contains {conflicts.map((c) => allergenLabel[c].toLowerCase()).join(' and ')}.
					Check with the kitchen before you fire it.
				</p>
			{/if}
		</fieldset>

		{#if partySize > 0}
			<fieldset>
				<legend class="mb-2 font-semibold">Seat</legend>
				<div class="flex flex-wrap gap-2">
					{#each Array.from({ length: partySize + 1 }, (_, i) => (i + 1) % (partySize + 1)) as option (option)}
						<button
							type="button"
							aria-pressed={seat === option}
							onclick={() => (seat = option)}
							class={choice(seat === option)}
						>
							{seatLabel(option)}
						</button>
					{/each}
				</div>
			</fieldset>
		{/if}

		<Input label="Kitchen note" bind:value={note} maxlength={120} placeholder="Sauce on the side" />
	</div>

	{#snippet footer()}
		<div class="mr-auto flex items-center gap-1 rounded-xl border border-border">
			<button
				type="button"
				aria-label="One fewer"
				disabled={qty <= 1}
				onclick={() => (qty -= 1)}
				class="grid size-12 place-items-center rounded-l-xl hover:bg-field disabled:opacity-35"
			>
				<Minus class="size-5" />
			</button>
			<span class="min-w-8 text-center text-lg font-semibold tabular-nums" aria-live="polite">{qty}</span>
			<button
				type="button"
				aria-label="One more"
				disabled={qty >= 20}
				onclick={() => (qty += 1)}
				class="grid size-12 place-items-center rounded-r-xl hover:bg-field disabled:opacity-35"
			>
				<Plus class="size-5" />
			</button>
		</div>
		{#if line}<Button variant="ghost" onclick={onremove} disabled={busy}>Remove</Button>{/if}
		<Button
			variant="primary"
			disabled={missing.length > 0}
			loading={busy}
			onclick={() => onsave({ optionIds, allergies, note: note.trim(), qty, seat })}
		>
			{#if missing.length}
				Choose {missing[0]?.name.toLowerCase()}
			{:else}
				{line ? 'Save' : 'Add'} <span class="tabular-nums">{money(total)}</span>
			{/if}
		</Button>
	{/snippet}
</Modal>
