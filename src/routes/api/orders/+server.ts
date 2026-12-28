import { createOrderRequest, listOrdersQuery, orderDto, orderSummaryDto } from '#lib/contracts/index.js';
import { api, readBody, readQuery, requirePosUser, respond } from '#lib/server/http/api.js';
import { z } from 'zod';
import { orderService } from '#lib/server/services/orderService.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async (event) => {
	requirePosUser(event);
	const filter = readQuery(event, listOrdersQuery);
	return respond(z.array(orderSummaryDto), await orderService.list(event.locals.classroomId, filter));
});

export const POST: RequestHandler = api(async (event) => {
	const user = requirePosUser(event);
	const input = await readBody(event, createOrderRequest);
	return respond(orderDto, await orderService.create(event.locals.classroomId, user, input), 201);
});
