import { orderDto } from '#lib/contracts/index.js';
import { api, requirePosUser, respond } from '#lib/server/http/api.js';
import { orderService } from '#lib/server/services/orderService.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async (event) => {
	requirePosUser(event);
	return respond(orderDto, await orderService.get(event.locals.classroomId, event.params.id));
});
