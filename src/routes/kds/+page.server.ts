import { classroomService } from '#lib/server/services/classroomService.js';
import { kdsService } from '#lib/server/services/kdsService.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({
	classroom: await classroomService.get(locals.classroomId),
	snapshot: await kdsService.snapshot(locals.classroomId)
});
