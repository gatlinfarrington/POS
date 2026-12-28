import { gradebookDto } from '#lib/contracts/index.js';
import { api, requireTeacher, respond } from '#lib/server/http/api.js';
import { scenarioService } from '#lib/server/services/scenarioService.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async (event) => {
	requireTeacher(event);
	return respond(gradebookDto, { runs: await scenarioService.gradebook(event.locals.classroomId) });
});
