import { api, requireTeacher } from '#lib/server/http/api.js';
import { scenarioService } from '#lib/server/services/scenarioService.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async (event) => {
	requireTeacher(event);
	return new Response(await scenarioService.exportGradebook(event.locals.classroomId), {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': 'attachment; filename="gradebook.csv"',
			'cache-control': 'no-store'
		}
	});
});
