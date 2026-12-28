import { classroomService } from '#lib/server/services/classroomService.js';
import { menuService } from '#lib/server/services/menuService.js';
import { orderService } from '#lib/server/services/orderService.js';
import { scenarioService } from '#lib/server/services/scenarioService.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { classroomId, posUser: user } = locals;
	const classroom = await classroomService.get(classroomId);
	return {
		pos: {
			classroom,
			user,
			tables: await orderService.getFloor(classroomId),
			menu: await menuService.getActive(classroomId),
			scenarios: await scenarioService.list(classroomId),
			run: user ? await scenarioService.activeRun(classroomId, user) : null,
			counterOrders: user
				? await orderService.list(classroomId, { status: 'open', type: 'counter' })
				: []
		},
		demoPins: await classroomService.demoPins(classroomId)
	};
};
