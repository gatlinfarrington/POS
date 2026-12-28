<script lang="ts" module>
	import type { ManagerApproval } from '#lib/client/api.js';

	export interface ApprovalRequest {
		title: string;
		reasons: string[];
		/** Throws when the PIN is wrong or the change is refused. */
		apply: (approval: ManagerApproval) => Promise<void>;
	}
</script>

<script lang="ts">
	import { Modal } from '#lib/ui/index.js';
	import PinPad from '../shared/PinPad.svelte';

	let {
		request,
		isDemo,
		onclose
	}: { request: ApprovalRequest; isDemo: boolean; onclose: () => void } = $props();

	// svelte-ignore state_referenced_locally
	let reason = $state(request.reasons[0] ?? '');
	let error = $state('');

	async function submit(managerPin: string) {
		try {
			await request.apply({ managerPin, reason });
			onclose();
			return true;
		} catch (failure) {
			error = failure instanceof Error ? failure.message : 'That did not work. Try again.';
			return false;
		}
	}
</script>

<Modal
	open
	{onclose}
	title={request.title}
	description={`Choose a reason, then have a manager enter their PIN${isDemo ? '. In the demo it is 9999' : ''}.`}
	size="sm"
>
	<div class="mb-3 flex flex-wrap gap-2" role="group" aria-label="Reason">
		{#each request.reasons as option (option)}
			<button
				type="button"
				aria-pressed={option === reason}
				onclick={() => (reason = option)}
				class={[
					'min-h-12 rounded-xl border px-3.5 text-sm font-medium transition duration-150 ease-glide',
					option === reason
						? 'border-brand bg-brand-soft text-brand ring-1 ring-brand'
						: 'border-border hover:border-line'
				]}
			>
				{option}
			</button>
		{/each}
	</div>
	<PinPad label="Manager PIN" onsubmit={submit} {error} />
</Modal>
