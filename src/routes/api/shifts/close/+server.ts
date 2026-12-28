import { closeShiftRequest, shiftDto } from '#lib/contracts/index.js';
import { api, readBody, requireTeacher, respond } from '#lib/server/http/api.js';
import { shiftService } from '#lib/server/services/shiftService.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = api(async (event) => {
	requireTeacher(event);
	const { countedBy, drawer } = await readBody(event, closeShiftRequest);
	return respond(shiftDto, await shiftService.close(event.locals.classroomId, countedBy, drawer));
});
