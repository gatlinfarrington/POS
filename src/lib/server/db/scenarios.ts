import type { ScenarioSpec } from '../../domain/grading.js';

export interface ScenarioSeed {
	id: string;
	title: string;
	brief: string;
	steps: string[];
	level: 'Foundation' | 'Proficient' | 'Advanced';
	standards: string[];
	templateKey: string;
	spec: ScenarioSpec;
}

export const scenarioSeeds: ScenarioSeed[] = [
	{
		id: 'walk-up-exact-change',
		title: 'Walk-up order, exact change',
		brief: 'A guest at the counter orders two iced teas and a lemon tart, and pays with a $20 bill.',
		steps: [
			'Start a counter order.',
			'Ring in 2 Iced Teas and 1 Meyer Lemon Tart.',
			'Fire the order to the kitchen.',
			'Take $20.00 cash and count back exact change.'
		],
		level: 'Foundation',
		standards: ['AZ 11.6'],
		templateKey: 'bistro',
		spec: {
			serviceType: 'counter',
			items: [
				{ sku: 'b-tea', name: 'Iced Tea', qty: 2, modifiers: [], allergies: [] },
				{ sku: 'b-tart', name: 'Meyer Lemon Tart', qty: 1, modifiers: [], allergies: [] }
			],
			payments: [{ method: 'cash', tenderedCents: 2000 }]
		}
	},
	{
		id: 'table-4-nut-allergy',
		title: 'Table 4: nut allergy, staff discount, split check',
		brief:
			'Two teachers sit at Table 4. Seat 2 has a nut allergy. They get the 15% staff discount and split the check evenly. One pays with $40 cash, the other by card.',
		steps: [
			'Seat a party of 2 at Table 4.',
			'Seat 1: Copper State Burger, Medium, with Fries.',
			'Seat 2: Prickly Pear Salad, Dressing on the side, with a Nuts allergy alert.',
			'Fire the order.',
			'Apply a 15% discount. This needs a manager PIN.',
			'Split the check evenly, 2 ways.',
			'Check 1: take $40.00 cash and count back exact change.',
			'Check 2: run a card with a 20% tip.'
		],
		level: 'Proficient',
		standards: ['AZ 11.6', 'AZ 11.7', 'AZ 3.4'],
		templateKey: 'bistro',
		spec: {
			serviceType: 'dine_in',
			tableNumber: 4,
			partySize: 2,
			items: [
				{ sku: 'b-burger', name: 'Copper State Burger', qty: 1, seat: 1, modifiers: ['Medium', 'Fries'], allergies: [] },
				{ sku: 'b-pear', name: 'Prickly Pear Salad', qty: 1, seat: 2, modifiers: ['Dressing on the side'], allergies: ['nuts'] }
			],
			discount: { kind: 'percent', value: 1500 },
			split: { mode: 'even', ways: 2 },
			payments: [{ method: 'cash', tenderedCents: 4000 }, { method: 'card', tipBps: 2000 }]
		}
	},
	{
		id: 'table-7-manager-comp',
		title: 'Table 7: overcooked steak, manager comp',
		brief:
			'A party of 2 at Table 7. Seat 1 sends back an overcooked steak after it was fired, and the manager comps it. They pay together by card.',
		steps: [
			'Seat a party of 2 at Table 7.',
			'Seat 1: Mesquite Flat Iron Steak, Medium rare, with Roasted squash.',
			'Seat 2: Citrus Roast Chicken with Side salad.',
			'Fire the order.',
			'Comp the steak. This needs a manager PIN.',
			'Run one card with an 18% tip.'
		],
		level: 'Proficient',
		standards: ['AZ 11.6', 'AZ 11.7'],
		templateKey: 'bistro',
		spec: {
			serviceType: 'dine_in',
			tableNumber: 7,
			partySize: 2,
			items: [
				{ sku: 'b-steak', name: 'Mesquite Flat Iron Steak', qty: 1, seat: 1, modifiers: ['Medium rare', 'Roasted squash'], allergies: [], outcome: 'comped' },
				{ sku: 'b-chicken', name: 'Citrus Roast Chicken', qty: 1, seat: 2, modifiers: ['Side salad'], allergies: [] }
			],
			payments: [{ method: 'card', tipBps: 1800 }]
		}
	},
	{
		id: 'table-2-separate-checks',
		title: 'Table 2: separate checks, shellfish allergy',
		brief:
			'Two guests at Table 2 want separate checks. Seat 1 has a shellfish allergy and pays with a $50 bill. Seat 2 pays by card.',
		steps: [
			'Seat a party of 2 at Table 2.',
			'Seat 1: Little Gem Caesar with Grilled chicken and a Shellfish allergy alert, plus an Iced Tea.',
			'Seat 2: Green Chile Mac with Bacon, plus a Desert Lemonade.',
			'Fire the order.',
			'Split the check by seat.',
			'Seat 1: take $50.00 cash and count back exact change.',
			'Seat 2: run a card with a 15% tip.'
		],
		level: 'Advanced',
		standards: ['AZ 11.6', 'AZ 11.7', 'AZ 3.4'],
		templateKey: 'bistro',
		spec: {
			serviceType: 'dine_in',
			tableNumber: 2,
			partySize: 2,
			items: [
				{ sku: 'b-caesar', name: 'Little Gem Caesar', qty: 1, seat: 1, modifiers: ['Grilled chicken'], allergies: ['shellfish'] },
				{ sku: 'b-tea', name: 'Iced Tea', qty: 1, seat: 1, modifiers: [], allergies: [] },
				{ sku: 'b-pasta', name: 'Green Chile Mac', qty: 1, seat: 2, modifiers: ['Bacon'], allergies: [] },
				{ sku: 'b-lemonade', name: 'Desert Lemonade', qty: 1, seat: 2, modifiers: [], allergies: [] }
			],
			split: { mode: 'seat' },
			payments: [{ method: 'cash', tenderedCents: 5000 }, { method: 'card', tipBps: 1500 }]
		}
	},
	{
		id: 'cafe-morning-rush',
		title: 'Café morning rush',
		brief:
			'Before first bell, a guest with a dairy allergy orders an oat milk latte and a fruit cup, and pays with a $20 bill.',
		steps: [
			'Start a counter order.',
			'Ring in 1 Latte: Medium, Oat milk, with a Dairy allergy alert.',
			'Ring in 1 Fruit Cup.',
			'Fire the order.',
			'Take $20.00 cash and count back exact change.'
		],
		level: 'Foundation',
		standards: ['AZ 11.6', 'AZ 11.7', 'AZ 3.4'],
		templateKey: 'cafe',
		spec: {
			serviceType: 'counter',
			items: [
				{ sku: 'c-latte', name: 'Latte', qty: 1, modifiers: ['Medium', 'Oat milk'], allergies: ['dairy'] },
				{ sku: 'c-fruit', name: 'Fruit Cup', qty: 1, modifiers: [], allergies: [] }
			],
			payments: [{ method: 'cash', tenderedCents: 2000 }]
		}
	},
	{
		id: 'fast-casual-split-tender',
		title: 'Fast casual: part cash, part card',
		brief:
			'A guest orders a steak bowl with guacamole and an agua fresca, puts $10 cash toward it, and pays the rest by card with no tip.',
		steps: [
			'Start a counter order.',
			'Ring in 1 Sonoran Bowl: Steak, Cilantro rice, Guacamole.',
			'Ring in 1 Agua Fresca.',
			'Fire the order.',
			'Take $10.00 cash as a partial payment.',
			'Run a card for the rest with no tip.'
		],
		level: 'Proficient',
		standards: ['AZ 11.6'],
		templateKey: 'fast-casual',
		spec: {
			serviceType: 'counter',
			items: [
				{ sku: 'f-bowl', name: 'Sonoran Bowl', qty: 1, modifiers: ['Steak', 'Cilantro rice', 'Guacamole'], allergies: [] },
				{ sku: 'f-agua', name: 'Agua Fresca', qty: 1, modifiers: [], allergies: [] }
			],
			payments: [{ method: 'cash', tenderedCents: 1000 }, { method: 'card', tipBps: 0 }]
		}
	}
];
