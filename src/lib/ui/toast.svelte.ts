export interface ToastMessage {
	id: number;
	text: string;
	tone: 'neutral' | 'success' | 'danger';
}

const VISIBLE_MS = 4_000;
let nextId = 1;

class Toaster {
	messages = $state<ToastMessage[]>([]);

	show(text: string, tone: ToastMessage['tone'] = 'neutral') {
		const id = nextId++;
		this.messages = [...this.messages.slice(-2), { id, text, tone }];
		setTimeout(() => this.dismiss(id), tone === 'danger' ? VISIBLE_MS * 1.5 : VISIBLE_MS);
	}

	dismiss(id: number) {
		this.messages = this.messages.filter((message) => message.id !== id);
	}
}

export const toaster = new Toaster();
export const toast = (text: string) => toaster.show(text);
toast.success = (text: string) => toaster.show(text, 'success');
toast.error = (text: string) => toaster.show(text, 'danger');
