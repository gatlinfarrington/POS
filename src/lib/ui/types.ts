export type Tone = 'neutral' | 'brand' | 'warning' | 'danger' | 'ink';
export interface Option {
	value: string;
	label: string;
	disabled?: boolean;
}
