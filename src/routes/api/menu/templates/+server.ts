import { activateMenuRequest, menuDto, menuSummaryDto } from '#lib/contracts/index.js';
import { api, readBody, requireTeacher, respond } from '#lib/server/http/api.js';
import { z } from 'zod';
import { menuService } from '#lib/server/services/menuService.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async (event) => {
	requireTeacher(event);
	return respond(z.array(menuSummaryDto), await menuService.list(event.locals.classroomId));
});

export const POST: RequestHandler = api(async (event) => {
	requireTeacher(event);
	const { menuId } = await readBody(event, activateMenuRequest);
	return respond(menuDto, await menuService.activate(event.locals.classroomId, menuId));
});
