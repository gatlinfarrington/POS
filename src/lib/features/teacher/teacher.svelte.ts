import type {
	Classroom,
	Menu,
	MenuSummary,
	Scenario,
	ScenarioRun,
	ShiftOverview,
	Student
} from '#lib/contracts/index.js';
import { api, ApiError } from '#lib/client/api.js';
import { toast } from '#lib/ui/index.js';

export interface TeacherData {
	classroom: Classroom;
	students: Student[];
	menus: MenuSummary[];
	menu: Menu;
	shifts: ShiftOverview;
	scenarios: Scenario[];
	runs: ScenarioRun[];
}

export class TeacherState {
	classroom: Classroom = $state.raw()!;
	students: Student[] = $state.raw([]);
	menus: MenuSummary[] = $state.raw([]);
	menu: Menu = $state.raw()!;
	shifts: ShiftOverview = $state.raw()!;
	scenarios: Scenario[] = $state.raw([]);
	runs: ScenarioRun[] = $state.raw([]);
	busy = $state(false);

	constructor(data: TeacherData) {
		Object.assign(this, data);
	}

	/** Runs one action, confirms it, and reports whether it worked. */
	async act(work: () => Promise<unknown>, done?: string): Promise<boolean> {
		if (this.busy) return false;
		this.busy = true;
		try {
			await work();
			if (done) toast.success(done);
			return true;
		} catch (error) {
			if (error instanceof ApiError && error.code === 'teacher_only') location.reload();
			toast.error(error instanceof Error ? error.message : 'Something went wrong. Try again.');
			return false;
		} finally {
			this.busy = false;
		}
	}

	reloadMenu = async () => {
		[this.menu, this.menus, this.scenarios, this.classroom] = await Promise.all([
			api.menu(),
			api.menus(),
			api.scenarios(),
			api.classroom()
		]);
	};
	reloadStudents = async () => {
		this.students = await api.students();
	};
	reloadShifts = async () => {
		this.shifts = await api.shifts();
	};
	reloadRuns = async () => {
		this.runs = (await api.gradebook()).runs;
	};
}
