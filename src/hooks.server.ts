import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { prepareDatabase } from '#lib/server/db/index.js';
import { CLASSROOM_COOKIE, POS_COOKIE, TEACHER_COOKIE } from '#lib/server/http/cookies.js';
import { classroomService } from '#lib/server/services/classroomService.js';

export const init: ServerInit = prepareDatabase;

export const handle: Handle = async ({ event, resolve }) => {
	const { cookies, locals } = event;
	const classroom = await classroomService.resolve(cookies.get(CLASSROOM_COOKIE));
	locals.classroomId = classroom.id;
	locals.posUser = await classroomService.findPosUser(classroom.id, cookies.get(POS_COOKIE));
	locals.isTeacher = await classroomService.isTeacher(classroom.id, cookies.get(TEACHER_COOKIE));
	return resolve(event);
};
