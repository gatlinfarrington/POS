import { classroomService } from '#lib/server/services/classroomService.js';
import { menuService } from '#lib/server/services/menuService.js';
import { scenarioService } from '#lib/server/services/scenarioService.js';
import { shiftService } from '#lib/server/services/shiftService.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { classroomId, isTeacher } = locals;
	const classroom = await classroomService.get(classroomId);
	if (!isTeacher) return { classroom, teacher: null };
	return {
		classroom,
		teacher: {
			classroom,
			students: await classroomService.listStudents(classroomId),
			menus: await menuService.list(classroomId),
			menu: await menuService.getActive(classroomId),
			shifts: await shiftService.overview(classroomId),
			scenarios: await scenarioService.list(classroomId),
			runs: await scenarioService.gradebook(classroomId)
		}
	};
};
