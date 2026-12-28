import type { Cookies } from '@sveltejs/kit';
import { brand } from '../../config/brand.js';

export const CLASSROOM_COOKIE = `${brand.cookiePrefix}_classroom`;
export const POS_COOKIE = `${brand.cookiePrefix}_pos`;
export const TEACHER_COOKIE = `${brand.cookiePrefix}_teacher`;

/** `secure` follows the protocol so iPads can reach a classroom laptop over plain http. */
export function setCookie(
	cookies: Cookies,
	url: { protocol: string },
	name: string,
	value: string,
	expires: Date
): void {
	cookies.set(name, value, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		expires
	});
}
