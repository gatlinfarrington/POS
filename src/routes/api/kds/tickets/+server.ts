import { kdsSnapshotDto } from '#lib/contracts/index.js';
import { api, respond } from '#lib/server/http/api.js';
import { kdsService } from '#lib/server/services/kdsService.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async ({ locals }) =>
	respond(kdsSnapshotDto, await kdsService.snapshot(locals.classroomId))
);
