<script lang="ts">
	import { api } from '#lib/client/api.js';
	import { Button, Input } from '#lib/ui/index.js';
	import PinPad from '../shared/PinPad.svelte';
	import type { PosState } from './pos.svelte.js';

	let {
		pos,
		demoPins
	}: { pos: PosState; demoPins: { displayName: string; pin: string }[] } = $props();

	let error = $state('');
	let code = $state('');
	let codeError = $state('');
	let joining = $state(false);

	async function submit(pin: string) {
		error = (await pos.signIn(pin)) ?? '';
		return error === '';
	}

	async function join(event: SubmitEvent) {
		event.preventDefault();
		try {
			await api.joinClassroom(code);
			location.reload();
		} catch (failure) {
			codeError = failure instanceof Error ? failure.message : 'Could not join.';
		}
	}
</script>

<div class="flex min-h-0 flex-1 items-start justify-center overflow-y-auto p-4 sm:items-center">
	<div class="grid w-full max-w-3xl animate-pop-in overflow-hidden rounded-3xl border border-border bg-surface shadow-lifted md:grid-cols-2">
		<div class="p-6 sm:p-8">
			<h1 class="text-center text-xl font-semibold">Enter your server PIN</h1>
			<div class="mt-3"><PinPad label="Server PIN" onsubmit={submit} {error} /></div>
		</div>
		<div class="border-t border-border bg-paper p-6 sm:p-8 md:border-t-0 md:border-l">
			{#if demoPins.length}
				<h2 class="font-semibold">Demo sign-ins</h2>
				<p class="mt-1 text-sm text-muted">Tap a name to sign in as that person.</p>
				<ul class="mt-4 grid gap-2">
					{#each demoPins as person (person.pin)}
						<li>
							<button
								type="button"
								onclick={() => submit(person.pin)}
								class="flex min-h-12 w-full items-center justify-between rounded-xl border border-border bg-surface px-4 font-medium transition duration-200 ease-glide hover:border-line active:scale-[0.99]"
							>
								{person.displayName}
								<span class="font-semibold tracking-widest text-brand tabular-nums">{person.pin}</span>
							</button>
						</li>
					{/each}
				</ul>
			{:else}
				<h2 class="font-semibold">{pos.classroom.name}</h2>
				<p class="mt-1 text-sm text-muted">Your teacher has your four-digit PIN.</p>
			{/if}
			<div class="mt-5 border-t border-border pt-4">
				{#if joining}
					<form class="flex items-start gap-2" onsubmit={join}>
						<Input
							label="Class code"
							hideLabel
							placeholder="Class code"
							autocapitalize="characters"
							autocomplete="off"
							maxlength={12}
							bind:value={code}
							error={codeError}
							class="flex-1"
						/>
						<Button type="submit" variant="ink" disabled={!code.trim()}>Join</Button>
					</form>
				{:else}
					<Button variant="ghost" size="sm" class="-ml-3.5 min-h-12" onclick={() => (joining = true)}>
						Join a different class
					</Button>
				{/if}
			</div>
		</div>
	</div>
</div>
