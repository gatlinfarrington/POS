<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import { toaster } from './toast.svelte.js';
</script>

<!-- Render once, near the root of the app. Call toast() from anywhere. -->
<div
	aria-live="polite"
	class="pointer-events-none fixed inset-x-3 bottom-4 z-[60] flex flex-col items-center gap-2"
>
	{#each toaster.messages as message (message.id)}
		<button
			type="button"
			onclick={() => toaster.dismiss(message.id)}
			class={[
				'pointer-events-auto flex min-h-12 max-w-md animate-pop-in items-center gap-2.5 rounded-2xl px-4 py-2.5 text-left text-[0.9375rem] font-medium text-on-brand shadow-lifted',
				message.tone === 'danger' ? 'bg-danger' : 'bg-ink'
			]}
		>
			{#if message.tone === 'danger'}<CircleAlert class="size-5 shrink-0" />{/if}
			{#if message.tone === 'success'}<Check class="size-5 shrink-0" />{/if}
			{message.text}
		</button>
	{/each}
</div>
