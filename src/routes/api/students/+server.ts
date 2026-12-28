import { createStudentRequest, studentDto } from '#lib/contracts/index.js';
import { api, readBody, requireTeacher, respond } from '#lib/server/http/api.js';
import { z } from 'zod';
import { classroomService } from '#lib/server/services/classroomService.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = api(async (event) => {
	requireTeacher(event);
	return respond(z.array(studentDto), await classroomService.listStudents(event.locals.classroomId));
});

export const POST: RequestHandler = api(async (event) => {
	requireTeacher(event);
	const input = await readBody(event, createStudentRequest);
	return respond(studentDto, await classroomService.addStudent(event.locals.classroomId, input), 201);
});
