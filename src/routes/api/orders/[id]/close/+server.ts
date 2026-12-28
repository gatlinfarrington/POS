import { okSchema } from '#lib/contracts/index.js';
import { api, requirePosUser, respond } from '#lib/server/http/api.js';
import { orderService } from '#lib/server/services/orderService.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = api(async (event) => {
	requirePosUser(event);
	await orderService.closeWithoutPayment(event.locals.classroomId, event.params.id);
	return respond(okSchema, { ok: true });
});
