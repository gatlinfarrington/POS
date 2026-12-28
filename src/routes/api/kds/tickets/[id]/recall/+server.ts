import { ticketDto } from '#lib/contracts/index.js';
import { api, respond } from '#lib/server/http/api.js';
import { kdsService } from '#lib/server/services/kdsService.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = api(async ({ locals, params }) =>
	respond(ticketDto, await kdsService.recall(locals.classroomId, params.id))
);
