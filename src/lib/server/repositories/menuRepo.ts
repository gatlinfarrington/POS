import { and, asc, eq, inArray, max } from 'drizzle-orm';
import type { Db } from '../db/index.js';
import { menuCategories, menuItems, menus, modifierGroups, modifierOptions } from '../db/schema.js';

export type MenuRow = typeof menus.$inferSelect;
export type CategoryRow = typeof menuCategories.$inferSelect;
export type MenuItemRow = typeof menuItems.$inferSelect;
export type GroupRow = typeof modifierGroups.$inferSelect & {
	options: (typeof modifierOptions.$inferSelect)[];
};
export interface GroupInput {
	name: string;
	required: boolean;
	maxSelect: number;
	options: { name: string; priceCents: number }[];
}

export const menuRepo = {
	async listMenus(db: Db, classroomId: string): Promise<MenuRow[]> {
		return await db.select().from(menus).where(eq(menus.classroomId, classroomId));
	},
	async findMenu(db: Db, classroomId: string, id: string): Promise<MenuRow | undefined> {
		return (
			await db
				.select()
				.from(menus)
				.where(and(eq(menus.classroomId, classroomId), eq(menus.id, id)))
		)[0];
	},
	async insertMenu(db: Db, values: typeof menus.$inferInsert): Promise<MenuRow> {
		return (await db.insert(menus).values(values).returning())[0]!;
	},

	async listCategories(db: Db, menuId: string): Promise<CategoryRow[]> {
		return await db
			.select()
			.from(menuCategories)
			.where(eq(menuCategories.menuId, menuId))
			.orderBy(asc(menuCategories.position));
	},
	async insertCategory(db: Db, values: typeof menuCategories.$inferInsert): Promise<CategoryRow> {
		return (await db.insert(menuCategories).values(values).returning())[0]!;
	},

	async listItems(db: Db, menuId: string): Promise<MenuItemRow[]> {
		const rows = await db
			.select({ item: menuItems })
			.from(menuItems)
			.innerJoin(menuCategories, eq(menuItems.categoryId, menuCategories.id))
			.where(eq(menuCategories.menuId, menuId))
			.orderBy(asc(menuItems.position));
		return rows.map((row) => row.item);
	},
	/** Finds an item only if it is on the given menu. */
	async findItem(db: Db, menuId: string, itemId: string): Promise<MenuItemRow | undefined> {
		const rows = await db
			.select({ item: menuItems })
			.from(menuItems)
			.innerJoin(menuCategories, eq(menuItems.categoryId, menuCategories.id))
			.where(and(eq(menuCategories.menuId, menuId), eq(menuItems.id, itemId)));
		return rows[0]?.item;
	},
	async nextItemPosition(db: Db, categoryId: string): Promise<number> {
		const rows = await db
			.select({ last: max(menuItems.position) })
			.from(menuItems)
			.where(eq(menuItems.categoryId, categoryId));
		return (rows[0]?.last ?? -1) + 1;
	},
	async insertItem(db: Db, values: typeof menuItems.$inferInsert): Promise<MenuItemRow> {
		return (await db.insert(menuItems).values(values).returning())[0]!;
	},
	async updateItem(db: Db, id: string, values: Partial<typeof menuItems.$inferInsert>) {
		await db.update(menuItems).set(values).where(eq(menuItems.id, id));
	},
	async deleteItem(db: Db, id: string) {
		await db.delete(menuItems).where(eq(menuItems.id, id));
	},

	async listGroups(db: Db, itemIds: string[]): Promise<GroupRow[]> {
		if (itemIds.length === 0) return [];
		const groups = await db
			.select()
			.from(modifierGroups)
			.where(inArray(modifierGroups.menuItemId, itemIds))
			.orderBy(asc(modifierGroups.position));
		if (groups.length === 0) return [];
		const options = await db
			.select()
			.from(modifierOptions)
			.where(
				inArray(
					modifierOptions.groupId,
					groups.map((group) => group.id)
				)
			)
			.orderBy(asc(modifierOptions.position));
		return groups.map((group) => ({
			...group,
			options: options.filter((option) => option.groupId === group.id)
		}));
	},
	async replaceGroups(db: Db, menuItemId: string, groups: GroupInput[]) {
		await db.delete(modifierGroups).where(eq(modifierGroups.menuItemId, menuItemId));
		for (const [position, group] of groups.entries()) {
			const inserted = await db
				.insert(modifierGroups)
				.values({
					menuItemId,
					name: group.name,
					required: group.required,
					maxSelect: group.maxSelect,
					position
				})
				.returning();
			await db.insert(modifierOptions).values(
				group.options.map((option, index) => ({
					groupId: inserted[0]!.id,
					name: option.name,
					priceCents: option.priceCents,
					position: index
				}))
			);
		}
	}
};
