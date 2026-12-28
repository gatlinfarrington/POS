import type { Menu, MenuItem, MenuSummary, ModifierGroupInput } from '../../contracts/index.js';
import type { Allergen } from '../../domain/order.js';
import { getDb, transaction, type Db } from '../db/index.js';
import { publish } from '../realtime/bus.js';
import { classroomRepo } from '../repositories/classroomRepo.js';
import { menuRepo } from '../repositories/menuRepo.js';
import { AppError, notFound } from './errors.js';

export async function activeMenuId(db: Db, classroomId: string): Promise<string> {
	const classroom = await classroomRepo.findById(db, classroomId);
	if (!classroom?.activeMenuId) throw notFound('Active menu');
	return classroom.activeMenuId;
}

export async function loadActiveMenu(db: Db, classroomId: string): Promise<Menu> {
	const menu = await menuRepo.findMenu(db, classroomId, await activeMenuId(db, classroomId));
	if (!menu) throw notFound('Active menu');
	const [categories, items] = [
		await menuRepo.listCategories(db, menu.id),
		await menuRepo.listItems(db, menu.id)
	];
	const groups = await menuRepo.listGroups(
		db,
		items.map((item) => item.id)
	);
	return {
		id: menu.id,
		templateKey: menu.templateKey,
		name: menu.name,
		categories: categories.map((category) => ({
			id: category.id,
			name: category.name,
			items: items
				.filter((item) => item.categoryId === category.id)
				.map((item) => ({ ...item, groups: groups.filter((g) => g.menuItemId === item.id) }))
		}))
	};
}

function assertGroups(groups: ModifierGroupInput[]): void {
	for (const group of groups) {
		if (group.maxSelect > group.options.length) {
			throw new AppError(
				400,
				'invalid_modifiers',
				`"${group.name}" allows more choices than it has options.`
			);
		}
	}
}

async function assertCategory(db: Db, menuId: string, categoryId: string): Promise<void> {
	const categories = await menuRepo.listCategories(db, menuId);
	if (!categories.some((category) => category.id === categoryId)) throw notFound('Category');
}

async function loadItem(db: Db, classroomId: string, itemId: string): Promise<MenuItem> {
	const menu = await loadActiveMenu(db, classroomId);
	const item = menu.categories.flatMap((c) => c.items).find((candidate) => candidate.id === itemId);
	if (!item) throw notFound('Menu item');
	return item;
}

export const menuService = {
	getActive: (classroomId: string): Promise<Menu> => loadActiveMenu(getDb(), classroomId),

	async list(classroomId: string): Promise<MenuSummary[]> {
		const db = getDb();
		const active = await activeMenuId(db, classroomId);
		return (await menuRepo.listMenus(db, classroomId)).map((menu) => ({
			...menu,
			active: menu.id === active
		}));
	},

	/** Each template keeps its own edits, so switching back and forth loses nothing. */
	async activate(classroomId: string, menuId: string): Promise<Menu> {
		const menu = await transaction(async (tx) => {
			if (!(await menuRepo.findMenu(tx, classroomId, menuId))) throw notFound('Menu');
			await classroomRepo.update(tx, classroomId, { activeMenuId: menuId });
			return loadActiveMenu(tx, classroomId);
		});
		publish(classroomId, { type: 'menu' });
		return menu;
	},

	async createItem(
		classroomId: string,
		input: {
			categoryId: string;
			name: string;
			priceCents: number;
			contains: Allergen[];
			groups: ModifierGroupInput[];
		}
	): Promise<MenuItem> {
		const { groups, ...values } = input;
		assertGroups(groups);
		const item = await transaction(async (tx) => {
			await assertCategory(tx, await activeMenuId(tx, classroomId), input.categoryId);
			const row = await menuRepo.insertItem(tx, {
				...values,
				sku: `custom-${crypto.randomUUID()}`,
				position: await menuRepo.nextItemPosition(tx, input.categoryId)
			});
			await menuRepo.replaceGroups(tx, row.id, groups);
			return loadItem(tx, classroomId, row.id);
		});
		publish(classroomId, { type: 'menu' });
		return item;
	},

	async updateItem(
		classroomId: string,
		itemId: string,
		changes: {
			categoryId?: string | undefined;
			name?: string | undefined;
			priceCents?: number | undefined;
			contains?: Allergen[] | undefined;
			is86?: boolean | undefined;
			groups?: ModifierGroupInput[] | undefined;
		}
	): Promise<MenuItem> {
		const { groups, ...values } = changes;
		if (groups) assertGroups(groups);
		const item = await transaction(async (tx) => {
			const menuId = await activeMenuId(tx, classroomId);
			if (!(await menuRepo.findItem(tx, menuId, itemId))) throw notFound('Menu item');
			if (values.categoryId) await assertCategory(tx, menuId, values.categoryId);
			if (Object.values(values).some((value) => value !== undefined)) {
				await menuRepo.updateItem(tx, itemId, values);
			}
			if (groups) await menuRepo.replaceGroups(tx, itemId, groups);
			return loadItem(tx, classroomId, itemId);
		});
		publish(classroomId, { type: 'menu' });
		return item;
	},

	async removeItem(classroomId: string, itemId: string): Promise<void> {
		await transaction(async (tx) => {
			const menuId = await activeMenuId(tx, classroomId);
			if (!(await menuRepo.findItem(tx, menuId, itemId))) throw notFound('Menu item');
			await menuRepo.deleteItem(tx, itemId);
		});
		publish(classroomId, { type: 'menu' });
	}
};
