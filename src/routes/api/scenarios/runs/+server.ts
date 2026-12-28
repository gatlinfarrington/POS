import { scenarioRunDto, startScenarioRequest } from '#lib/contracts/index.js';
import { api, readBody, requirePosUser, respond } from '#lib/server/http/api.js';
import { scenarioService } from '#lib/server/services/scenarioService.js';
import type { RequestHandler } from './$types';

/** The signed-in student's attempt in progress, or null. */
export const GET: RequestHandler = api(async (event) => {
	const user = requirePosUser(event);
	return respond(
		scenarioRunDto.nullable(),
		await scenarioService.activeRun(event.locals.classroomId, user)
	);
});

export const POST: RequestHandler = api(async (event) => {
	const user = requirePosUser(event);
	const { scenarioId } = await readBody(event, startScenarioRequest);
	return respond(
		scenarioRunDto,
		await scenarioService.start(event.locals.classroomId, user, scenarioId),
		201
	);
});
