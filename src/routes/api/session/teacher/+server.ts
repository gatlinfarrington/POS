import { okSchema, signInRequest } from '#lib/contracts/index.js';
import { api, readBody, respond } from '#lib/server/http/api.js';
import { setCookie, TEACHER_COOKIE } from '#lib/server/http/cookies.js';
import { classroomService } from '#lib/server/services/classroomService.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = api(async (event) => {
	const { pin } = await readBody(event, signInRequest);
	const attempt = { pin, client: event.getClientAddress() };
	const session = await classroomService.signInTeacher(event.locals.classroomId, attempt);
	setCookie(event.cookies, event.url, TEACHER_COOKIE, session.token, session.expiresAt);
	return respond(okSchema, { ok: true });
});

export const DELETE: RequestHandler = api(async ({ cookies }) => {
	await classroomService.signOut(cookies.get(TEACHER_COOKIE));
	cookies.delete(TEACHER_COOKIE, { path: '/' });
	return respond(okSchema, { ok: true });
});
