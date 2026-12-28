import { orderDto, updateLineRequest } from '#lib/contracts/index.js';
import { api, readBody, requirePosUser, respond } from '#lib/server/http/api.js';
import { orderService } from '#lib/server/services/orderService.js';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = api(async (event) => {
	requirePosUser(event);
	const changes = await readBody(event, updateLineRequest);
	const { id, lineId } = event.params;
	return respond(
		orderDto,
		await orderService.updateLine(event.locals.classroomId, id, lineId, changes)
	);
});

export const DELETE: RequestHandler = api(async (event) => {
	requirePosUser(event);
	const { id, lineId } = event.params;
	return respond(orderDto, await orderService.removeLine(event.locals.classroomId, id, lineId));
});
