import { openShiftRequest, shiftOverviewDto } from '#lib/contracts/index.js';
import { api, readBody, requireTeacher, respond } from '#lib/server/http/api.js';
import { shiftService } from '#lib/server/services/shiftService.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async (event) => {
	requireTeacher(event);
	return respond(shiftOverviewDto, await shiftService.overview(event.locals.classroomId));
});

export const POST: RequestHandler = api(async (event) => {
	requireTeacher(event);
	const { openingFloatCents } = await readBody(event, openShiftRequest);
	const { classroomId } = event.locals;
	await shiftService.open(classroomId, openingFloatCents);
	return respond(shiftOverviewDto, await shiftService.overview(classroomId), 201);
});
