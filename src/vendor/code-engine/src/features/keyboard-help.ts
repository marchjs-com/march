// Keyboard help: Ctrl+M switches Tab between indenting and moving the focus (the way out of the
// editor's Tab trap), F6 / Shift+F6 walk the focus through the editor's open parts (text, find
// box, bottom panel, status bar), and a command done with the mouse that also has a shortcut
// shows that shortcut once (shortcutHints).
import { bindingOf, commandLabel } from '../commands.ts';
import type { Editor } from '../editor.ts';

export function toggleTabFocus(ed: Editor): boolean {
  ed.tabFocusMode = !ed.tabFocusMode;
  ed.host.classList.toggle('ce-tabfocus', ed.tabFocusMode);
  const text = ed.tabFocusMode ? ed.phrases.tabFocusOn : ed.phrases.tabFocusOff;
  ed.toast(text);
  ed.announce(text);
  return true;
}

/** Focusable parts of the editor in visiting order, the text first. */
export function focusRegions(ed: Editor): HTMLElement[] {
  const shown = (el: Element | null) => !!el && !el.closest('[hidden]') && (el as HTMLElement).offsetParent !== null;
  const list: (HTMLElement | null)[] = [
    ed.els.input,
    ed.host.querySelector<HTMLElement>('input.ce-find'),
    ed.host.querySelector<HTMLElement>('.ce-bottom .ce-bottom-list'),
    ed.host.querySelector<HTMLElement>('.ce-status [tabindex]'),
  ];
  return list.filter((el, i) => el && (i === 0 || shown(el))) as HTMLElement[];
}

/** Moves the focus to the next (dir 1) or previous (-1) part. */
export function cycleFocus(ed: Editor, dir: number): boolean {
  const list = focusRegions(ed);
  if (list.length < 2) return false;
  const active = document.activeElement;
  // The part holding the focus (any button of the status bar, any field of the find box).
  const box = (el: Element) => el.closest('.ce-panel, .ce-bottom, .ce-status') ?? el;
  let at = list.findIndex((el) => el === active || (active && box(el).contains(active)));
  if (at < 0) at = 0;
  const next = list[(at + dir + list.length) % list.length];
  next.focus({ preventScroll: true });
  return true;
}

/** F6 anywhere inside the editor (the parts outside the text area have no keymap). */
export function installKeyboardHelp(ed: Editor): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'F6' || e.ctrlKey || e.altKey || e.metaKey || !ed.options.panelFocusKeys) return;
    if (cycleFocus(ed, e.shiftKey ? -1 : 1)) { e.preventDefault(); e.stopPropagation(); }
  };
  ed.host.addEventListener('keydown', onKey);
  return () => ed.host.removeEventListener('keydown', onKey);
}

/** Commands whose shortcut was already shown in this page. */
const shown = new Set<string>();

/**
 * After a command done with the mouse: "Tip: Ctrl+/ does this too", once per command.
 */
export function shortcutHint(ed: Editor, command: string): boolean {
  if (!ed.options.shortcutHints || shown.has(command)) return false;
  const keys = bindingOf(ed, command);
  if (!keys) return false;
  shown.add(command);
  ed.toast(ed.phrases.shortcutHint.replace('{keys}', keys).replace('{command}', commandLabel(ed, command)));
  return true;
}
/** Forgets which hints were shown (tests). */
export function resetShortcutHints(): void { shown.clear(); }
