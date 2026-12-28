import { menuItemDto, okSchema, updateMenuItemRequest } from '#lib/contracts/index.js';
import { api, readBody, requireTeacher, respond } from '#lib/server/http/api.js';
import { menuService } from '#lib/server/services/menuService.js';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = api(async (event) => {
	requireTeacher(event);
	const changes = await readBody(event, updateMenuItemRequest);
	const { locals, params } = event;
	return respond(menuItemDto, await menuService.updateItem(locals.classroomId, params.id, changes));
});

export const DELETE: RequestHandler = api(async (event) => {
	requireTeacher(event);
	await menuService.removeItem(event.locals.classroomId, event.params.id);
	return respond(okSchema, { ok: true });
});
