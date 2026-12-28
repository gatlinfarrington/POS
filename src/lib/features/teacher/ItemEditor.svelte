<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import type { MenuItemInput } from '#lib/client/api.js';
	import type { Menu, MenuItem } from '#lib/contracts/index.js';
	import { parseDollars } from '#lib/domain/money.js';
	import { ALLERGENS, type Allergen } from '#lib/domain/order.js';
	import { Button, Input, Modal, SegmentedControl, Select } from '#lib/ui/index.js';
	import { allergenLabel } from '../shared/format.js';

	let {
		menu,
		item,
		categoryId: initialCategory,
		busy,
		onclose,
		onsave,
		onremove
	}: {
		menu: Menu;
		item: MenuItem | null;
		categoryId: string;
		busy: boolean;
		onclose: () => void;
		onsave: (input: MenuItemInput) => void;
		onremove: () => void;
	} = $props();

	const toDollars = (cents: number) => (cents / 100).toFixed(2);

	// The editor is remounted for each item, so starting values are read once on purpose.
	// svelte-ignore state_referenced_locally
	const start = item;
	let name = $state(start?.name ?? '');
	let price = $state(start ? toDollars(start.priceCents) : '');
	// svelte-ignore state_referenced_locally
	let categoryId = $state(initialCategory);
	let contains: Allergen[] = $state(start?.contains ?? []);
	let groups = $state(
		start?.groups.map((group) => ({
			name: group.name,
			kind: group.required ? 'required' : 'optional',
			options: group.options.map((o) => ({ name: o.name, price: toDollars(o.priceCents) }))
		})) ?? []
	);

	const priceCents = $derived(parseDollars(price));
	const valid = $derived(
		name.trim() !== '' &&
			priceCents !== null &&
			groups.every(
				(g) =>
					g.name.trim() !== '' &&
					g.options.length > 0 &&
					g.options.every((o) => o.name.trim() !== '' && parseDollars(o.price || '0') !== null)
			)
	);

	const addGroup = () =>
		groups.push({ name: '', kind: 'required', options: [{ name: '', price: '0.00' }] });

	function save(event: SubmitEvent) {
		event.preventDefault();
		if (!valid || priceCents === null) return;
		onsave({
			name: name.trim(),
			priceCents,
			categoryId,
			contains,
			groups: groups.map((group) => ({
				name: group.name.trim(),
				required: group.kind === 'required',
				maxSelect: group.kind === 'required' ? 1 : group.options.length,
				options: group.options.map((option) => ({
					name: option.name.trim(),
					priceCents: parseDollars(option.price || '0') ?? 0
				}))
			}))
		});
	}
</script>

<Modal open {onclose} title={item ? `Edit ${item.name}` : 'Add a menu item'} size="lg">
	<form id="item-editor" class="grid gap-5" onsubmit={save}>
		<div class="grid gap-4 sm:grid-cols-[2fr_1fr_1.2fr]">
			<Input label="Name" bind:value={name} maxlength={40} autocomplete="off" required />
			<Input label="Price" prefix="$" inputmode="decimal" bind:value={price} autocomplete="off" required />
			<Select
				label="Category"
				bind:value={categoryId}
				options={menu.categories.map((c) => ({ value: c.id, label: c.name }))}
			/>
		</div>

		<fieldset>
			<legend class="mb-2 text-sm font-medium">Contains allergens</legend>
			<div class="flex flex-wrap gap-2">
				{#each ALLERGENS as allergen (allergen)}
					<button
						type="button"
						aria-pressed={contains.includes(allergen)}
						onclick={() =>
							(contains = contains.includes(allergen)
								? contains.filter((a) => a !== allergen)
								: [...contains, allergen])}
						class="min-h-12 rounded-xl border border-border px-4 font-medium transition duration-150 ease-glide hover:border-line aria-pressed:border-danger aria-pressed:bg-danger-soft aria-pressed:text-danger"
					>
						{allergenLabel[allergen]}
					</button>
				{/each}
			</div>
		</fieldset>

		<div>
			<div class="mb-2 flex items-center justify-between">
				<h3 class="font-semibold">Modifiers</h3>
				<Button variant="ghost" size="sm" class="min-h-12" onclick={addGroup}><Plus class="size-4" />Add group</Button>
			</div>
			{#if groups.length === 0}
				<p class="text-sm text-muted">No choices. Servers can add this item with one tap.</p>
			{/if}
			<div class="grid gap-4">
				{#each groups as group, groupIndex (groupIndex)}
					<fieldset class="rounded-2xl border border-border bg-paper p-4">
						<legend class="sr-only">Modifier group {groupIndex + 1}</legend>
						<div class="flex flex-wrap items-end gap-3">
							<Input label="Group name" placeholder="Side" bind:value={group.name} maxlength={30} class="flex-1 basis-40" />
							<SegmentedControl
								label="Group type"
								size="sm"
								options={[
									{ value: 'required', label: 'Pick one' },
									{ value: 'optional', label: 'Add-ons' }
								]}
								value={group.kind}
								onchange={(kind) => (group.kind = kind)}
							/>
							<Button
								variant="ghost"
								class="px-3.5"
								aria-label={`Remove group ${group.name || groupIndex + 1}`}
								onclick={() => groups.splice(groupIndex, 1)}
							>
								<Trash2 class="size-4" />
							</Button>
						</div>
						<ul class="mt-3 grid gap-2">
							{#each group.options as option, optionIndex (optionIndex)}
								<li class="flex items-center gap-2">
									<Input label="Option name" hideLabel placeholder="Option" bind:value={option.name} maxlength={40} class="flex-1" />
									<Input label="Upcharge" hideLabel prefix="+$" inputmode="decimal" bind:value={option.price} class="w-28 shrink-0" />
									<Button
										variant="ghost"
										class="px-3.5"
										aria-label={`Remove option ${option.name || optionIndex + 1}`}
										disabled={group.options.length === 1}
										onclick={() => group.options.splice(optionIndex, 1)}
									>
										<Trash2 class="size-4" />
									</Button>
								</li>
							{/each}
						</ul>
						<Button
							variant="ghost"
							size="sm"
							class="mt-2 min-h-12"
							disabled={group.options.length >= 12}
							onclick={() => group.options.push({ name: '', price: '0.00' })}
						>
							<Plus class="size-4" />Add option
						</Button>
					</fieldset>
				{/each}
			</div>
		</div>
	</form>
	{#snippet footer()}
		{#if item}
			<Button variant="ghost" class="mr-auto" disabled={busy} onclick={onremove}>Delete item</Button>
		{/if}
		<Button onclick={onclose}>Cancel</Button>
		<Button variant="primary" type="submit" form="item-editor" disabled={!valid} loading={busy}>Save item</Button>
	{/snippet}
</Modal>
