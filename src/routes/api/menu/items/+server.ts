import { createMenuItemRequest, menuItemDto } from '#lib/contracts/index.js';
import { api, readBody, requireTeacher, respond } from '#lib/server/http/api.js';
import { menuService } from '#lib/server/services/menuService.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = api(async (event) => {
	requireTeacher(event);
	const input = await readBody(event, createMenuItemRequest);
	return respond(menuItemDto, await menuService.createItem(event.locals.classroomId, input), 201);
});
