<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import X from '@lucide/svelte/icons/x';
	import { brand as product } from '#lib/config/brand.js';
	import PreviewCard from '#lib/features/marketing/PreviewCard.svelte';
	import BrandMark from '#lib/features/shared/BrandMark.svelte';
	import { money } from '#lib/features/shared/format.js';
	import { Button, PillNav } from '#lib/ui/index.js';

	const price = money(product.priceCents).replace(/\.00$/, '');
	const mail = (subject: string) =>
		`mailto:${product.contactEmail}?subject=${encodeURIComponent(subject)}`;

	const standards = [
		{
			code: '11.6',
			text: 'Demonstrate cash handling procedures for processing guest checks, including point of sale systems (POS)',
			practice:
				'Students ring in orders, take cash and simulated cards, count back change, split checks and balance a drawer at closeout.'
		},
		{
			code: '11.7',
			text: 'Practice sales techniques for service personnel including menu knowledge, suggestive selling, and special requests',
			practice:
				'Modifiers, add-ons and kitchen notes make students ask the questions a guest expects to hear.'
		},
		{
			code: '3.4',
			text: 'Recognize the Big 9 food allergens',
			practice:
				'Gluten, nut, dairy and shellfish alerts follow the order from the table to the kitchen screen. Missing one fails a graded scenario.'
		}
	];

	const screens = [
		{
			href: '/pos',
			name: 'Register',
			text: 'A dining room of 12 tables plus a café counter. Seat guests, take orders by seat, fire courses, split checks and print receipts.'
		},
		{
			href: '/kds',
			name: 'Kitchen display',
			text: 'Open it on a second Chromebook or iPad. Tickets arrive the moment they are fired, with a running timer and allergy alerts.'
		},
		{
			href: '/teacher',
			name: 'Teacher console',
			text: 'Assign PINs, edit the menu, run the closeout and see who has passed each scenario. One button resets the room for the next period.'
		}
	];

	const kept = ['A first name or initials', 'A 4-digit PIN you can change', 'Practice orders and drawer counts', 'Scenario scores'];
	const never = ['Student emails or full names', 'ID numbers, birthdays or photos', 'Real card numbers', 'Merchant or bank accounts'];

	const faqs = [
		{
			q: 'Does it take real payments?',
			a: 'No. Cards are simulated: students tap, insert or swipe on screen and nothing is charged. There is no field for a card number and no merchant account to set up. Cash practice works with play money or an empty drawer.'
		},
		{
			q: 'What equipment do we need?',
			a: 'A web browser. It is laid out for Chromebooks and iPads. One device can switch between screens, and two devices let one student serve while another runs the kitchen. A receipt printer is optional; receipts are sized for 80mm paper and print from the browser.'
		},
		{
			q: 'How are students graded?',
			a: 'Six scenarios give students a table, a guest request and a payment to handle. The register checks the order, modifiers, allergies, discounts, change and tips, then scores the attempt. You get a mastery table, a printable rubric and a CSV for your gradebook.'
		},
		{
			q: 'Can we use our own menu?',
			a: 'Yes. Start from the bistro, café or fast casual menu, then change items, prices and modifiers. Your edits stay when you reset for the next class.'
		},
		{
			q: 'Can we pay with a purchase order or Perkins V funds?',
			a: 'We accept purchase orders. Many programs pay for classroom technology through Perkins V. Your district decides what is allowable, and we can send a quote describing how the software is used to go with your request.'
		},
		{
			q: 'Is it endorsed by the state or by ProStart?',
			a: `No. ${product.name} is an independent training tool. We mapped it to the published Arizona Culinary Arts standards, and teachers can use it alongside ProStart lessons on guest service and handling payments.`
		}
	];
</script>

<svelte:head>
	<title>{product.name} | {product.tagline}</title>
	<meta name="description" content={product.description} />
</svelte:head>

<PillNav
	links={[
		{ href: '#standards', label: 'Standards' },
		{ href: '#pricing', label: 'Pricing' },
		{ href: '#faq', label: 'FAQ' },
		{ href: '/teacher', label: 'Teachers' }
	]}
>
	{#snippet brand()}<BrandMark />{/snippet}
	{#snippet actions()}
		<Button href="/pos" variant="primary" size="sm" class="min-h-11 rounded-full">Try the live POS</Button>
	{/snippet}
</PillNav>

<main>
	<section class="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:pt-20 lg:pb-28">
		<div>
			<h1 class="editorial text-5xl sm:text-6xl xl:text-7xl">Run the dinner rush before it's real.</h1>
			<p class="mt-6 max-w-lg text-lg leading-relaxed text-muted">
				{product.name} is a practice point of sale for high school culinary programs. Students take orders,
				fire tickets and count back change. No money moves, and no student accounts are needed.
			</p>
			<div class="mt-8 flex flex-wrap gap-3">
				<Button href="/pos" variant="primary" size="lg">Try the live POS<ArrowRight class="size-5" /></Button>
				<Button href="#standards" size="lg">See the standards</Button>
			</div>
			<p class="mt-4 text-sm text-muted">Opens a sample classroom. Practice PINs are on the screen.</p>
		</div>
		<PreviewCard />
	</section>

	<section id="standards" class="scroll-mt-20 border-y border-border bg-surface">
		<div class="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
			<h2 class="editorial max-w-3xl text-4xl sm:text-5xl">Built around Arizona Culinary Arts Standard 11.6</h2>
			<p class="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
				The standard asks students to handle guest checks on a POS. Commercial systems need a merchant
				account to do that. Here the whole check is practice, from first order to drawer count.
			</p>
			<dl class="mt-12 divide-y divide-border border-y border-border">
				{#each standards as standard (standard.code)}
					<div class="grid gap-x-10 gap-y-3 py-7 md:grid-cols-[5rem_1fr_1fr]">
						<dt class="editorial text-4xl text-brand tabular-nums md:row-span-1">{standard.code}</dt>
						<dd class="font-medium">{standard.text}</dd>
						<dd class="text-muted">{standard.practice}</dd>
					</div>
				{/each}
			</dl>
			<p class="mt-6 max-w-2xl text-muted">
				Teaching ProStart? Use the same scenarios to practice guest service and payment handling in your
				own lab.
			</p>
		</div>
	</section>

	<section class="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
		<h2 class="editorial max-w-3xl text-4xl sm:text-5xl">Three screens, one classroom</h2>
		<ul class="mt-10 divide-y divide-border border-y border-border">
			{#each screens as screen (screen.href)}
				<li>
					<a
						href={screen.href}
						class="group grid items-center gap-x-10 gap-y-2 py-7 md:grid-cols-[16rem_1fr_auto]"
					>
						<span class="text-xl font-semibold">{screen.name}</span>
						<span class="max-w-2xl text-muted">{screen.text}</span>
						<span class="flex min-h-12 items-center gap-2 font-semibold text-brand">
							Open
							<ArrowRight class="size-5 transition-transform duration-200 ease-glide group-hover:translate-x-1" />
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>

	<section class="bg-brand-soft">
		<div class="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-24">
			<div>
				<h2 class="editorial text-4xl sm:text-5xl">Nothing sensitive to protect</h2>
				<p class="mt-5 max-w-md text-lg leading-relaxed text-muted">
					The safest student record is the one you never collect. Teachers add a first name or initials,
					and that is all a student needs to start.
				</p>
			</div>
			<div class="grid gap-8 sm:grid-cols-2">
				<div>
					<h3 class="font-semibold">What it stores</h3>
					<ul class="mt-4 space-y-3">
						{#each kept as item (item)}
							<li class="flex gap-2.5"><Check class="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />{item}</li>
						{/each}
					</ul>
				</div>
				<div>
					<h3 class="font-semibold">What it never asks for</h3>
					<ul class="mt-4 space-y-3">
						{#each never as item (item)}
							<li class="flex gap-2.5"><X class="mt-0.5 size-5 shrink-0 text-muted" aria-hidden="true" />{item}</li>
						{/each}
					</ul>
				</div>
			</div>
		</div>
	</section>

	<section id="pricing" class="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-24">
		<div class="grid gap-10 lg:grid-cols-2 lg:items-center">
			<div>
				<h2 class="editorial text-4xl sm:text-5xl">One price for the whole school</h2>
				<p class="mt-5 max-w-md text-lg leading-relaxed text-muted">
					Every student, every section and every teacher in your culinary program is included.
				</p>
			</div>
			<div class="rounded-3xl border border-border bg-surface p-7 shadow-soft sm:p-9">
				<p class="flex items-baseline gap-2">
					<span class="editorial text-6xl tabular-nums">{price}</span>
					<span class="text-muted">per school, per {product.pricePeriod}</span>
				</p>
				<ul class="mt-6 space-y-3">
					{#each ['Unlimited students and class periods', 'Register, kitchen display and teacher console', 'All menus and graded scenarios', 'Purchase orders welcome', 'Perkins V grant friendly'] as item (item)}
						<li class="flex gap-2.5"><Check class="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />{item}</li>
					{/each}
				</ul>
				<Button href={mail(`${product.name} quote request`)} variant="primary" size="lg" block class="mt-8">Request a quote</Button>
			</div>
		</div>
	</section>

	<section id="faq" class="scroll-mt-20 border-t border-border bg-surface">
		<div class="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_2fr] lg:py-24">
			<h2 class="editorial text-4xl sm:text-5xl">Questions teachers ask</h2>
			<div class="divide-y divide-border border-y border-border">
				{#each faqs as faq (faq.q)}
					<details class="group">
						<summary class="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
							{faq.q}
							<ChevronDown class="size-5 shrink-0 text-muted transition-transform duration-200 ease-glide group-open:rotate-180" aria-hidden="true" />
						</summary>
						<p class="max-w-prose pb-6 leading-relaxed text-muted">{faq.a}</p>
					</details>
				{/each}
			</div>
		</div>
	</section>

	<section class="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6 lg:py-28">
		<h2 class="editorial mx-auto max-w-2xl text-4xl sm:text-6xl">Try it with your next class</h2>
		<p class="mx-auto mt-5 max-w-lg text-lg text-muted">
			Open the sample classroom now, or write to us about setting up your program.
		</p>
		<div class="mt-8 flex flex-wrap justify-center gap-3">
			<Button href="/pos" variant="primary" size="lg">Try the live POS</Button>
			<Button href={mail(`Question about ${product.name}`)} size="lg">Email us</Button>
		</div>
		<p class="mt-5 text-sm text-muted">{product.contactEmail}</p>
	</section>
</main>

<footer class="border-t border-border">
	<div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-8 text-sm text-muted sm:px-6">
		<p>{product.name}. For training only. No real payments are processed.</p>
		<nav aria-label="Footer" class="flex gap-6">
			<a class="flex min-h-11 items-center hover:text-ink" href="/pos">Register</a>
			<a class="flex min-h-11 items-center hover:text-ink" href="/kds">Kitchen</a>
			<a class="flex min-h-11 items-center hover:text-ink" href="/teacher">Teacher</a>
		</nav>
	</div>
</footer>
