import { orderDto, voidLineRequest } from '#lib/contracts/index.js';
import { api, readBody, requirePosUser, respond } from '#lib/server/http/api.js';
import { orderService } from '#lib/server/services/orderService.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = api(async (event) => {
	requirePosUser(event);
	const { managerPin, reason } = await readBody(event, voidLineRequest);
	const approval = { pin: managerPin, reason, client: event.getClientAddress() };
	const { locals, params } = event;
	return respond(orderDto, await orderService.voidLine(locals.classroomId, params.id, params.lineId, approval));
});
