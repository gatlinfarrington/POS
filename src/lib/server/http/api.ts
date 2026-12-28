import { isHttpError, isRedirect, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import type { PosUser } from '../../contracts/index.js';
import { AppError } from '../services/errors.js';

const fail = (status: number, code: string, message: string) =>
	Response.json({ error: { code, message } }, { status });

/** Wraps an endpoint so every failure comes back as `{ error: { code, message } }`. */
export function api<E extends RequestEvent>(handler: (event: E) => Promise<Response>) {
	return async (event: E): Promise<Response> => {
		try {
			return await handler(event);
		} catch (error) {
			if (error instanceof AppError) return fail(error.status, error.code, error.message);
			if (isHttpError(error) || isRedirect(error)) throw error;
			console.error(`${event.request.method} ${event.url.pathname}`, error);
			return fail(500, 'internal', 'Something went wrong. Try again.');
		}
	};
}

function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
	const result = schema.safeParse(value);
	if (result.success) return result.data;
	const issue = result.error.issues[0];
	const field = issue?.path.join('.');
	throw new AppError(
		400,
		'invalid_request',
		`${field ? `${field}: ` : ''}${issue?.message ?? 'Invalid request'}`
	);
}

export async function readBody<S extends z.ZodType>(
	event: RequestEvent,
	schema: S
): Promise<z.output<S>> {
	let body: unknown;
	try {
		body = await event.request.json();
	} catch {
		throw new AppError(400, 'invalid_json', 'The request body is not valid JSON.');
	}
	return parse(schema, body);
}

export const readQuery = <S extends z.ZodType>(event: RequestEvent, schema: S): z.output<S> =>
	parse(schema, Object.fromEntries(event.url.searchParams));

/** Checks the response against its contract, which also strips any field the contract leaves out. */
export function respond<S extends z.ZodType>(schema: S, data: z.input<S>, status = 200): Response {
	return Response.json(schema.parse(data), { status });
}

export function requirePosUser({ locals }: RequestEvent): PosUser {
	if (!locals.posUser) throw new AppError(401, 'signed_out', 'Sign in with your PIN first.');
	return locals.posUser;
}

export function requireTeacher({ locals }: RequestEvent): void {
	if (!locals.isTeacher) {
		throw new AppError(401, 'teacher_only', 'Sign in to the teacher console first.');
	}
}
