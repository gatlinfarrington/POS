import type { PosUser } from '#lib/contracts/index.js';

declare global {
	namespace App {
		interface Locals {
			classroomId: string;
			posUser: PosUser | null;
			isTeacher: boolean;
		}
	}
}

export {};
