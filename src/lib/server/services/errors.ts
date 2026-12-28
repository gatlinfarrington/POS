/** An expected failure with a message that is safe to show to the person using the app. */
export class AppError extends Error {
	constructor(
		readonly status: 400 | 401 | 403 | 404 | 409 | 429,
		readonly code: string,
		message: string
	) {
		super(message);
		this.name = 'AppError';
	}
}

export const notFound = (what: string) => new AppError(404, 'not_found', `${what} was not found.`);
export const conflict = (code: string, message: string) => new AppError(409, code, message);
