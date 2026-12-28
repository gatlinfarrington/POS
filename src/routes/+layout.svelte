<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { brand } from '#lib/config/brand.js';
	import PrintHost from '#lib/features/print/PrintHost.svelte';
	import { Toast } from '#lib/ui/index.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<title>{brand.name}</title>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
<Toast />
<PrintHost />
