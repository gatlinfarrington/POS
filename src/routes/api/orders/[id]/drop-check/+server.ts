import { orderDto } from '#lib/contracts/index.js';
import { api, requirePosUser, respond } from '#lib/server/http/api.js';
import { orderService } from '#lib/server/services/orderService.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = api(async (event) => {
	requirePosUser(event);
	const { locals, params } = event;
	return respond(orderDto, await orderService.dropCheck(locals.classroomId, params.id));
});
