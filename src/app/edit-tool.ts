/** What a click on the canvas does. */
export type EditTool = 'watch' | 'food' | 'nest' | 'erase';

export interface EditToolOption {
  readonly tool: EditTool;
  readonly icon: string;
  readonly label: string;
  /** Keyboard shortcut (when shortcuts are on). */
  readonly key: string;
}

export const EDIT_TOOLS: readonly EditToolOption[] = [
  { tool: 'watch', icon: '👆', label: 'Watch', key: '1' },
  { tool: 'food', icon: '🍎', label: 'Food', key: '2' },
  { tool: 'nest', icon: '🏠', label: 'Nest', key: '3' },
  { tool: 'erase', icon: '🧽', label: 'Erase', key: '4' },
];
