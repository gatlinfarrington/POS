import { paymentRequest, paymentResultDto } from '#lib/contracts/index.js';
import { api, readBody, requirePosUser, respond } from '#lib/server/http/api.js';
import { paymentService } from '#lib/server/services/paymentService.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = api(async (event) => {
	requirePosUser(event);
	const request = await readBody(event, paymentRequest);
	const { locals, params } = event;
	return respond(
		paymentResultDto,
		await paymentService.pay(locals.classroomId, params.id, request),
		201
	);
});
