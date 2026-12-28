import { okSchema } from '#lib/contracts/index.js';
import { api, requireTeacher, respond } from '#lib/server/http/api.js';
import { shiftService } from '#lib/server/services/shiftService.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = api(async (event) => {
	requireTeacher(event);
	await shiftService.resetPeriod(event.locals.classroomId);
	return respond(okSchema, { ok: true });
});
