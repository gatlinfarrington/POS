import { okSchema } from '#lib/contracts/index.js';
import { api, requirePosUser, respond } from '#lib/server/http/api.js';
import { scenarioService } from '#lib/server/services/scenarioService.js';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = api(async (event) => {
	const user = requirePosUser(event);
	await scenarioService.abandon(event.locals.classroomId, user, event.params.id);
	return respond(okSchema, { ok: true });
});
