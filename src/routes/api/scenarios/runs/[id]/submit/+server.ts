import { scenarioRunDto } from '#lib/contracts/index.js';
import { api, requirePosUser, respond } from '#lib/server/http/api.js';
import { scenarioService } from '#lib/server/services/scenarioService.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = api(async (event) => {
	const user = requirePosUser(event);
	return respond(
		scenarioRunDto,
		await scenarioService.submit(event.locals.classroomId, user, event.params.id)
	);
});
