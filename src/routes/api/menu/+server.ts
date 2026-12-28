import { menuDto } from '#lib/contracts/index.js';
import { api, respond } from '#lib/server/http/api.js';
import { menuService } from '#lib/server/services/menuService.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async ({ locals }) =>
	respond(menuDto, await menuService.getActive(locals.classroomId))
);
