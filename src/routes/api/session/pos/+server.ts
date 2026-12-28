import { okSchema, posUserDto, signInRequest } from '#lib/contracts/index.js';
import { api, readBody, respond } from '#lib/server/http/api.js';
import { POS_COOKIE, setCookie } from '#lib/server/http/cookies.js';
import { classroomService } from '#lib/server/services/classroomService.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = api(async (event) => {
	const { pin } = await readBody(event, signInRequest);
	const attempt = { pin, client: event.getClientAddress() };
	const session = await classroomService.signInToPos(event.locals.classroomId, attempt);
	setCookie(event.cookies, event.url, POS_COOKIE, session.token, session.expiresAt);
	return respond(posUserDto, session.user);
});

export const DELETE: RequestHandler = api(async ({ cookies }) => {
	await classroomService.signOut(cookies.get(POS_COOKIE));
	cookies.delete(POS_COOKIE, { path: '/' });
	return respond(okSchema, { ok: true });
});
