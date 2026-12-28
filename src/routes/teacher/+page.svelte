<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { api } from '#lib/client/api.js';
	import { brand } from '#lib/config/brand.js';
	import BrandMark from '#lib/features/shared/BrandMark.svelte';
	import PinPad from '#lib/features/shared/PinPad.svelte';
	import Console from '#lib/features/teacher/Console.svelte';
	import { Button, PillNav } from '#lib/ui/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let error = $state('');

	async function signIn(pin: string) {
		try {
			await api.signInTeacher(pin);
			error = '';
			await refreshAll();
			return true;
		} catch (failure) {
			error = failure instanceof Error ? failure.message : 'Could not sign in.';
			return false;
		}
	}

	async function signOut() {
		await api.signOutTeacher();
		await refreshAll();
	}
</script>

<svelte:head><title>Teacher console | {brand.name}</title></svelte:head>

<PillNav
	currentPath="/teacher"
	links={[
		{ href: '/teacher', label: 'Teacher' },
		{ href: '/pos', label: 'Register' },
		{ href: '/kds', label: 'Kitchen' }
	]}
>
	{#snippet brand()}<BrandMark />{/snippet}
	{#snippet actions()}
		{#if data.teacher}
			<Button size="sm" variant="ghost" class="min-h-11 rounded-full" onclick={signOut}>Sign out</Button>
		{:else}
			<Button size="sm" variant="ghost" class="min-h-11 rounded-full" href="/">Back to demo</Button>
		{/if}
	{/snippet}
</PillNav>

<main class="mx-auto max-w-6xl px-4 pt-10 pb-24 sm:px-6">
	{#if data.teacher}
		<Console data={data.teacher} />
	{:else}
		<div class="mx-auto max-w-sm rounded-3xl border border-border bg-surface p-7 shadow-soft">
			<h1 class="text-center text-xl font-semibold">Teacher console</h1>
			<p class="mt-1 text-center text-muted">{data.classroom.name}</p>
			<div class="mt-4"><PinPad label="Teacher PIN" onsubmit={signIn} {error} /></div>
			{#if data.classroom.isDemo}
				<p class="mt-5 rounded-xl bg-brand-soft px-4 py-3 text-center text-sm text-brand">
					Demo mode. The teacher PIN is <strong class="tabular-nums">9999</strong>.
				</p>
			{/if}
		</div>
	{/if}
</main>
