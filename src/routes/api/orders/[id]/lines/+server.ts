import { addLineRequest, orderDto } from '#lib/contracts/index.js';
import { api, readBody, requirePosUser, respond } from '#lib/server/http/api.js';
import { orderService } from '#lib/server/services/orderService.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = api(async (event) => {
	requirePosUser(event);
	const input = await readBody(event, addLineRequest);
	const { locals, params } = event;
	return respond(orderDto, await orderService.addLine(locals.classroomId, params.id, input));
});
