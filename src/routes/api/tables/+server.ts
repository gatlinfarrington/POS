import { tableDto } from '#lib/contracts/index.js';
import { api, respond } from '#lib/server/http/api.js';
import { z } from 'zod';
import { orderService } from '#lib/server/services/orderService.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async ({ locals }) =>
	respond(z.array(tableDto), await orderService.getFloor(locals.classroomId))
);
