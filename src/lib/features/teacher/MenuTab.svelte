<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import { api, type MenuItemInput } from '#lib/client/api.js';
	import type { MenuItem } from '#lib/contracts/index.js';
	import { Badge, Button, Card, DataTable, Switch } from '#lib/ui/index.js';
	import { money } from '../shared/format.js';
	import ItemEditor from './ItemEditor.svelte';
	import type { TeacherState } from './teacher.svelte.js';

	let { teacher }: { teacher: TeacherState } = $props();

	let editing = $state.raw<{ item: MenuItem | null; categoryId: string } | null>(null);

	const activate = (menuId: string, name: string) =>
		teacher.act(async () => {
			await api.activateMenu(menuId);
			await teacher.reloadMenu();
		}, `The register now uses ${name}`);

	const set86 = (item: MenuItem, is86: boolean) =>
		teacher.act(
			async () => {
				await api.updateMenuItem(item.id, { is86 });
				await teacher.reloadMenu();
			},
			is86 ? `${item.name} is 86'd` : `${item.name} is back on`
		);

	async function save(input: MenuItemInput) {
		const item = editing?.item;
		const saved = await teacher.act(async () => {
			if (item) await api.updateMenuItem(item.id, input);
			else await api.createMenuItem(input);
			await teacher.reloadMenu();
		}, `${input.name} saved`);
		if (saved) editing = null;
	}

	async function remove() {
		const item = editing?.item;
		if (!item) return;
		const removed = await teacher.act(async () => {
			await api.removeMenuItem(item.id);
			await teacher.reloadMenu();
		}, `${item.name} deleted`);
		if (removed) editing = null;
	}
</script>

<div class="grid gap-3 sm:grid-cols-3">
	{#each teacher.menus as menu (menu.id)}
		<div
			class={[
				'flex flex-col justify-between gap-4 rounded-2xl border p-5',
				menu.active ? 'border-brand-border bg-brand-soft' : 'border-border bg-surface'
			]}
		>
			<div>
				<h2 class="font-semibold">{menu.name}</h2>
				<p class="mt-1 text-sm text-muted">{menu.description}</p>
			</div>
			{#if menu.active}
				<p class="flex min-h-12 items-center font-semibold text-brand">In use on the register</p>
			{:else}
				<Button disabled={teacher.busy} onclick={() => activate(menu.id, menu.name)}>Use this menu</Button>
			{/if}
		</div>
	{/each}
</div>

<div class="mt-6 grid gap-5">
	{#each teacher.menu.categories as category (category.id)}
		<Card title={category.name} padded={false}>
			{#snippet actions()}
				<Button onclick={() => (editing = { item: null, categoryId: category.id })}>
					<Plus class="size-4" />Add item
				</Button>
			{/snippet}
			<DataTable
				caption={`${category.name} items`}
				empty="No items in this category."
				rows={category.items}
				rowKey={(item) => item.id}
				columns={[
					{ key: 'name', label: 'Item' },
					{ key: 'price', label: 'Price', align: 'right' },
					{ key: 'is86', label: 'Available', align: 'center' },
					{ key: 'edit', label: 'Edit', align: 'right', hideLabel: true }
				]}
			>
				{#snippet cell(item, key)}
					{#if key === 'name'}
						<span class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
							<span class={['font-medium', item.is86 && 'text-muted line-through']}>{item.name}</span>
							{#if item.is86}<Badge tone="danger">86'd</Badge>{/if}
						</span>
						{#if item.groups.length}
							<span class="block text-sm text-muted">{item.groups.map((g) => g.name).join(', ')}</span>
						{/if}
					{:else if key === 'price'}
						<span class="tabular-nums">{money(item.priceCents)}</span>
					{:else if key === 'is86'}
						<Switch
							checked={!item.is86}
							label={`${item.name} is available`}
							disabled={teacher.busy}
							onchange={(available) => set86(item, !available)}
						/>
					{:else}
						<Button
							variant="ghost"
							aria-label={`Edit ${item.name}`}
							onclick={() => (editing = { item, categoryId: category.id })}
						>
							Edit
						</Button>
					{/if}
				{/snippet}
			</DataTable>
		</Card>
	{/each}
</div>

{#if editing}
	<ItemEditor
		menu={teacher.menu}
		item={editing.item}
		categoryId={editing.categoryId}
		busy={teacher.busy}
		onclose={() => (editing = null)}
		onsave={save}
		onremove={remove}
	/>
{/if}
