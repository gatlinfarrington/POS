import type { Allergen } from '../../domain/order.js';

export interface TemplateGroup {
	name: string;
	required: boolean;
	maxSelect: number;
	options: [name: string, priceCents: number][];
}

export interface TemplateItem {
	sku: string;
	name: string;
	priceCents: number;
	contains: Allergen[];
	groups: TemplateGroup[];
	is86?: boolean;
}

export interface MenuTemplate {
	key: string;
	name: string;
	description: string;
	categories: { name: string; items: TemplateItem[] }[];
}

const pickOne = (name: string, ...options: (string | [string, number])[]): TemplateGroup => ({
	name,
	required: true,
	maxSelect: 1,
	options: options.map((option) => (typeof option === 'string' ? [option, 0] : option))
});

const addOns = (name: string, ...options: [string, number][]): TemplateGroup => ({
	name,
	required: false,
	maxSelect: options.length,
	options
});

const item = (
	sku: string,
	name: string,
	priceCents: number,
	contains: Allergen[] = [],
	groups: TemplateGroup[] = [],
	is86 = false
): TemplateItem => ({ sku, name, priceCents, contains, groups, is86 });

const cookTemp = pickOne('Cook temp', 'Rare', 'Medium rare', 'Medium', 'Medium well', 'Well done');
const side = pickOne('Side', 'Fries', 'Side salad', 'Roasted squash', ['Mac and cheese', 200]);
const dressing = pickOne('Dressing', 'Citrus vinaigrette', 'Ranch', 'Dressing on the side');
const milk = pickOne('Milk', 'Whole milk', 'Skim milk', ['Oat milk', 75], ['Almond milk', 75]);
const size = pickOne('Size', 'Small', ['Medium', 75], ['Large', 125]);
const espresso = addOns('Add-ons', ['Extra shot', 100], ['Vanilla syrup', 60], ['Caramel drizzle', 60]);

export const menuTemplates: MenuTemplate[] = [
	{
		key: 'bistro',
		name: 'Culinary Bistro',
		description: 'Full-service dining room with starters, mains and dessert.',
		categories: [
			{
				name: 'Starters',
				items: [
					item('b-soup', 'Roasted Tomato Soup', 650, ['dairy']),
					item('b-calamari', 'Crispy Calamari', 1195, ['gluten', 'shellfish'], [
						addOns('Add-ons', ['Extra aioli', 75])
					]),
					item('b-bruschetta', 'Heirloom Bruschetta', 875, ['gluten']),
					item('b-shrimp', 'Chile-Lime Shrimp Skewers', 1250, ['shellfish']),
					item('b-elote', 'Street Corn Dip', 895, ['dairy'])
				]
			},
			{
				name: 'Salads',
				items: [
					item('b-pear', 'Prickly Pear Salad', 1150, ['nuts', 'dairy'], [
						dressing,
						addOns('Add-ons', ['Grilled chicken', 450], ['Grilled shrimp', 600])
					]),
					item('b-caesar', 'Little Gem Caesar', 1050, ['gluten', 'dairy'], [
						addOns('Add-ons', ['Grilled chicken', 450], ['Grilled shrimp', 600])
					])
				]
			},
			{
				name: 'Mains',
				items: [
					item('b-burger', 'Copper State Burger', 1450, ['gluten', 'dairy'], [
						cookTemp,
						side,
						addOns('Add-ons', ['Bacon', 200], ['Avocado', 175], ['Gluten-free bun', 150])
					]),
					item('b-steak', 'Mesquite Flat Iron Steak', 2450, ['dairy'], [
						cookTemp,
						side,
						addOns('Add-ons', ['Herb butter', 100], ['Sautéed mushrooms', 250])
					]),
					item('b-chicken', 'Citrus Roast Chicken', 1895, [], [side]),
					item('b-pasta', 'Green Chile Mac', 1595, ['gluten', 'dairy'], [
						addOns('Add-ons', ['Bacon', 200], ['Grilled chicken', 450])
					]),
					item('b-trout', 'Pan-Seared Trout', 2195, ['nuts', 'dairy'], [side], true)
				]
			},
			{
				name: 'Desserts',
				items: [
					item('b-tart', 'Meyer Lemon Tart', 795, ['gluten', 'dairy']),
					item('b-brownie', 'Mesquite Pecan Brownie', 725, ['gluten', 'nuts', 'dairy'], [
						addOns('Add-ons', ['Vanilla ice cream', 200])
					]),
					item('b-sorbet', 'Prickly Pear Sorbet', 595)
				]
			},
			{
				name: 'Drinks',
				items: [
					item('b-tea', 'Iced Tea', 295),
					item('b-lemonade', 'Desert Lemonade', 375),
					item('b-soda', 'Fountain Soda', 295),
					item('b-coffee', 'Drip Coffee', 325)
				]
			}
		]
	},
	{
		key: 'cafe',
		name: 'Student Café',
		description: 'Walk-up coffee bar and bakery case for before school and lunch.',
		categories: [
			{
				name: 'Espresso',
				items: [
					item('c-latte', 'Latte', 425, ['dairy'], [size, milk, espresso]),
					item('c-iced-latte', 'Iced Latte', 450, ['dairy'], [size, milk, espresso]),
					item('c-mocha', 'Mocha', 475, ['dairy'], [size, milk, espresso]),
					item('c-americano', 'Americano', 325, [], [size])
				]
			},
			{
				name: 'Coffee and tea',
				items: [
					item('c-drip', 'Drip Coffee', 250, [], [size]),
					item('c-cold-brew', 'Cold Brew', 395, [], [size]),
					item('c-chai', 'Chai Latte', 425, ['dairy'], [size, milk]),
					item('c-lemonade', 'Lemonade', 300)
				]
			},
			{
				name: 'Bakery',
				items: [
					item('c-muffin', 'Blueberry Muffin', 325, ['gluten', 'dairy'], [
						addOns('Prep', ['Warmed', 0])
					]),
					item('c-croissant', 'Butter Croissant', 350, ['gluten', 'dairy'], [
						addOns('Prep', ['Warmed', 0])
					]),
					item('c-cookie', 'Chocolate Chip Cookie', 225, ['gluten', 'dairy']),
					item('c-banana', 'Banana Nut Bread', 325, ['gluten', 'nuts'])
				]
			},
			{
				name: 'Grab and go',
				items: [
					item('c-parfait', 'Yogurt Parfait', 475, ['dairy', 'nuts']),
					item('c-turkey', 'Turkey Pesto Panini', 795, ['gluten', 'nuts', 'dairy']),
					item('c-fruit', 'Fruit Cup', 395)
				]
			}
		]
	},
	{
		key: 'fast-casual',
		name: 'Fast Casual',
		description: 'Counter-order bowls, tacos and wraps with quick builds.',
		categories: [
			{
				name: 'Bowls',
				items: [
					item('f-bowl', 'Sonoran Bowl', 1095, ['dairy'], [
						pickOne('Protein', 'Chicken', 'Black beans', ['Steak', 250], ['Shrimp', 300]),
						pickOne('Base', 'Cilantro rice', 'Brown rice', 'Greens'),
						addOns('Add-ons', ['Guacamole', 225], ['Queso', 150])
					]),
					item('f-teriyaki', 'Teriyaki Bowl', 1050, ['gluten'], [
						pickOne('Protein', 'Chicken', 'Tofu', ['Shrimp', 300])
					])
				]
			},
			{
				name: 'Handhelds',
				items: [
					item('f-tacos', 'Street Tacos', 925, [], [
						pickOne('Tortilla', 'Corn', 'Flour'),
						pickOne('Protein', 'Chicken', 'Carne asada', ['Shrimp', 300])
					]),
					item('f-wrap', 'Chicken Caesar Wrap', 975, ['gluten', 'dairy']),
					item('f-quesadilla', 'Cheese Quesadilla', 795, ['gluten', 'dairy'], [
						addOns('Add-ons', ['Chicken', 300], ['Guacamole', 225])
					])
				]
			},
			{
				name: 'Sides',
				items: [
					item('f-chips', 'Chips and Salsa', 395),
					item('f-fries', 'Seasoned Fries', 375),
					item('f-corn', 'Elote Cup', 450, ['dairy'])
				]
			},
			{
				name: 'Drinks',
				items: [
					item('f-agua', 'Agua Fresca', 350),
					item('f-horchata', 'Horchata', 375, ['nuts']),
					item('f-soda', 'Fountain Soda', 275)
				]
			}
		]
	}
];
