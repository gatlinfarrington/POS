import { okSchema, studentDto, updateStudentRequest } from '#lib/contracts/index.js';
import { api, readBody, requireTeacher, respond } from '#lib/server/http/api.js';
import { classroomService } from '#lib/server/services/classroomService.js';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = api(async (event) => {
	requireTeacher(event);
	const changes = await readBody(event, updateStudentRequest);
	const { locals, params } = event;
	return respond(
		studentDto,
		await classroomService.updateStudent(locals.classroomId, params.id, changes)
	);
});

export const DELETE: RequestHandler = api(async (event) => {
	requireTeacher(event);
	await classroomService.removeStudent(event.locals.classroomId, event.params.id);
	return respond(okSchema, { ok: true });
});
