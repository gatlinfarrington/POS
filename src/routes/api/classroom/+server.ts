import { classroomDto, updateClassroomRequest } from '#lib/contracts/index.js';
import { api, readBody, requireTeacher, respond } from '#lib/server/http/api.js';
import { classroomService } from '#lib/server/services/classroomService.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async ({ locals }) =>
	respond(classroomDto, await classroomService.get(locals.classroomId))
);

export const PATCH: RequestHandler = api(async (event) => {
	requireTeacher(event);
	const changes = await readBody(event, updateClassroomRequest);
	return respond(classroomDto, await classroomService.update(event.locals.classroomId, changes));
});
