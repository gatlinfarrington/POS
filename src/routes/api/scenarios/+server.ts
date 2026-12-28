import { scenarioDto } from '#lib/contracts/index.js';
import { api, respond } from '#lib/server/http/api.js';
import { z } from 'zod';
import { scenarioService } from '#lib/server/services/scenarioService.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async ({ locals }) =>
	respond(z.array(scenarioDto), await scenarioService.list(locals.classroomId))
);
