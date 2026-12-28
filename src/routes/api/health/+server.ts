import { okSchema } from '#lib/contracts/index.js';
import { api, respond } from '#lib/server/http/api.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async () => respond(okSchema, { ok: true }));
