import { classroomDto, joinClassroomRequest } from '#lib/contracts/index.js';
import { api, readBody, respond } from '#lib/server/http/api.js';
import { CLASSROOM_COOKIE, setCookie } from '#lib/server/http/cookies.js';
import { classroomService } from '#lib/server/services/classroomService.js';
import type { RequestHandler } from './$types';

const REMEMBER_MS = 180 * 24 * 60 * 60 * 1000;

export const POST: RequestHandler = api(async (event) => {
	const { code } = await readBody(event, joinClassroomRequest);
	const classroom = await classroomService.join(code);
	const expires = new Date(Date.now() + REMEMBER_MS);
	setCookie(event.cookies, event.url, CLASSROOM_COOKIE, classroom.id, expires);
	return respond(classroomDto, classroom);
});
