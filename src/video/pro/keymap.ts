// The editor's shortcut map (march/video/pro/keymap): every command of the professional editor with its default keys,
// user remapping (saved as overrides only), conflict detection per scope, presets, and lookup from a key event. The
// ProVideoEditor registers these commands with the CommandPalette and dispatches keys through `match`.
//
// Pseudocode:
//   READ prop overrides (command → combos)
//   DERIVE effective map (defaults + overrides), conflicts (same combo, overlapping scope)
//   DERIVE command for a key event in the focused scope (panel first, then global)
//   STORE local overrides (by the caller)

/** Where a shortcut works: everywhere, or only while a panel has focus. */
export type KeyScope = "global" | "timeline" | "source" | "program" | "bins" | "color" | "graphics" | "audio" | "trim";

export interface KeyCommand {
  id: string;
  /** English title (the UI translates it with t``). */
  title: string;
  group: "Playback" | "Marks" | "Edit" | "Trim" | "Timeline" | "Clip" | "Tools" | "Workspace" | "File" | "Color" | "Graphics" | "Audio";
  keys: string[];
  scope?: KeyScope | undefined;
  /** Key-up matters too (J-K-L hold). */
  hold?: boolean | undefined;
}

/** The default map (professional editor conventions; combos use "mod" for Ctrl / ⌘). */
export const COMMANDS: readonly KeyCommand[] = [
  // playback
  { id: "play.toggle", title: "Play / pause", group: "Playback", keys: ["space"] },
  { id: "play.reverse", title: "Play reverse (J)", group: "Playback", keys: ["j"], hold: true },
  { id: "play.stop", title: "Stop (K)", group: "Playback", keys: ["k"], hold: true },
  { id: "play.forward", title: "Play forward (L)", group: "Playback", keys: ["l"], hold: true },
  { id: "frame.prev", title: "Previous frame", group: "Playback", keys: ["arrowleft"] },
  { id: "frame.next", title: "Next frame", group: "Playback", keys: ["arrowright"] },
  { id: "frame.prev10", title: "Back 10 frames", group: "Playback", keys: ["shift+arrowleft"] },
  { id: "frame.next10", title: "Forward 10 frames", group: "Playback", keys: ["shift+arrowright"] },
  { id: "edit.prev", title: "Previous edit point", group: "Playback", keys: ["arrowup"], scope: "timeline" },
  { id: "edit.next", title: "Next edit point", group: "Playback", keys: ["arrowdown"], scope: "timeline" },
  { id: "go.start", title: "Go to start", group: "Playback", keys: ["home"] },
  { id: "go.end", title: "Go to end", group: "Playback", keys: ["end"] },
  { id: "go.timecode", title: "Go to timecode", group: "Playback", keys: ["="] },
  { id: "play.loop", title: "Loop playback", group: "Playback", keys: ["mod+l"] },
  // marks
  { id: "mark.in", title: "Mark in", group: "Marks", keys: ["i"] },
  { id: "mark.out", title: "Mark out", group: "Marks", keys: ["o"] },
  { id: "mark.clip", title: "Mark clip", group: "Marks", keys: ["x"], scope: "timeline" },
  { id: "mark.clearIn", title: "Clear in", group: "Marks", keys: ["alt+i"] },
  { id: "mark.clearOut", title: "Clear out", group: "Marks", keys: ["alt+o"] },
  { id: "mark.clear", title: "Clear in and out", group: "Marks", keys: ["alt+x"] },
  { id: "go.in", title: "Go to in", group: "Marks", keys: ["shift+i"] },
  { id: "go.out", title: "Go to out", group: "Marks", keys: ["shift+o"] },
  { id: "marker.add", title: "Add marker", group: "Marks", keys: ["m"] },
  // three-point editing
  { id: "edit.insert", title: "Insert", group: "Edit", keys: [","] },
  { id: "edit.overwrite", title: "Overwrite", group: "Edit", keys: ["."] },
  { id: "edit.replace", title: "Replace", group: "Edit", keys: ["shift+r"] },
  { id: "edit.fitToFill", title: "Fit to fill", group: "Edit", keys: ["shift+f11"] },
  { id: "edit.lift", title: "Lift", group: "Edit", keys: [";"] },
  { id: "edit.extract", title: "Extract", group: "Edit", keys: ["'"] },
  { id: "edit.undo", title: "Undo", group: "Edit", keys: ["mod+z"] },
  { id: "edit.redo", title: "Redo", group: "Edit", keys: ["mod+shift+z", "mod+y"] },
  { id: "edit.cut", title: "Cut", group: "Edit", keys: ["mod+x"], scope: "timeline" },
  { id: "edit.copy", title: "Copy", group: "Edit", keys: ["mod+c"], scope: "timeline" },
  { id: "edit.paste", title: "Paste", group: "Edit", keys: ["mod+v"], scope: "timeline" },
  { id: "edit.pasteInsert", title: "Paste insert", group: "Edit", keys: ["mod+shift+v"], scope: "timeline" },
  { id: "edit.delete", title: "Delete (leave gap)", group: "Edit", keys: ["delete", "backspace"], scope: "timeline" },
  { id: "edit.rippleDelete", title: "Ripple delete", group: "Edit", keys: ["shift+delete", "shift+backspace"], scope: "timeline" },
  { id: "edit.split", title: "Split at playhead", group: "Edit", keys: ["mod+k"], scope: "timeline" },
  { id: "edit.splitAll", title: "Split all tracks", group: "Edit", keys: ["mod+shift+k"], scope: "timeline" },
  // trim
  { id: "trim.mode", title: "Trim mode", group: "Trim", keys: ["t"] },
  { id: "trim.sideA", title: "Trim outgoing side", group: "Trim", keys: ["["], scope: "trim" },
  { id: "trim.sideB", title: "Trim incoming side", group: "Trim", keys: ["]"], scope: "trim" },
  { id: "trim.roll", title: "Roll both sides", group: "Trim", keys: ["\\"], scope: "trim" },
  { id: "trim.left1", title: "Trim 1 frame left", group: "Trim", keys: ["mod+arrowleft"] },
  { id: "trim.right1", title: "Trim 1 frame right", group: "Trim", keys: ["mod+arrowright"] },
  { id: "trim.left5", title: "Trim 5 frames left", group: "Trim", keys: ["mod+shift+arrowleft"] },
  { id: "trim.right5", title: "Trim 5 frames right", group: "Trim", keys: ["mod+shift+arrowright"] },
  { id: "trim.extendEdit", title: "Extend edit to playhead", group: "Trim", keys: ["e"], scope: "timeline" },
  { id: "trim.rippleStart", title: "Ripple trim start to playhead", group: "Trim", keys: ["q"], scope: "timeline" },
  { id: "trim.rippleEnd", title: "Ripple trim end to playhead", group: "Trim", keys: ["w"], scope: "timeline" },
  // tools
  { id: "tool.select", title: "Selection tool", group: "Tools", keys: ["v"] },
  { id: "tool.blade", title: "Blade tool", group: "Tools", keys: ["b"] },
  { id: "tool.ripple", title: "Ripple edit tool", group: "Tools", keys: ["shift+b"] },
  { id: "tool.roll", title: "Rolling edit tool", group: "Tools", keys: ["n"] },
  { id: "tool.slip", title: "Slip tool", group: "Tools", keys: ["y"] },
  { id: "tool.slide", title: "Slide tool", group: "Tools", keys: ["u"] },
  { id: "tool.hand", title: "Hand tool", group: "Tools", keys: ["h"] },
  { id: "tool.zoom", title: "Zoom tool", group: "Tools", keys: ["z"] },
  // timeline
  { id: "timeline.snap", title: "Snapping", group: "Timeline", keys: ["s"], scope: "timeline" },
  { id: "timeline.linked", title: "Linked selection", group: "Timeline", keys: ["mod+shift+l"], scope: "timeline" },
  { id: "timeline.zoomIn", title: "Zoom in", group: "Timeline", keys: ["+", "mod+="], scope: "timeline" },
  { id: "timeline.zoomOut", title: "Zoom out", group: "Timeline", keys: ["-", "mod+-"], scope: "timeline" },
  { id: "timeline.zoomFit", title: "Zoom to fit", group: "Timeline", keys: ["shift+z"], scope: "timeline" },
  { id: "timeline.nest", title: "Nest selection", group: "Clip", keys: ["mod+alt+n"] },
  { id: "timeline.compound", title: "New compound clip", group: "Clip", keys: ["alt+g"] },
  // clip
  { id: "clip.speed", title: "Speed / duration", group: "Clip", keys: ["mod+r"] },
  { id: "clip.freeze", title: "Freeze frame", group: "Clip", keys: ["shift+n"] },
  { id: "clip.reverse", title: "Reverse clip", group: "Clip", keys: [] },
  { id: "clip.enable", title: "Enable / disable clip", group: "Clip", keys: ["shift+e"] },
  { id: "clip.unlink", title: "Link / unlink", group: "Clip", keys: ["mod+shift+u"] },
  { id: "clip.subclip", title: "Make subclip", group: "Clip", keys: ["mod+u"], scope: "source" },
  { id: "clip.matchFrame", title: "Match frame", group: "Clip", keys: ["f"] },
  { id: "clip.sync", title: "Synchronize by sound", group: "Audio", keys: ["mod+alt+s"] },
  { id: "audio.duck", title: "Auto duck music", group: "Audio", keys: [] },
  { id: "audio.gainUp", title: "Gain +1 dB", group: "Audio", keys: ["]"], scope: "audio" },
  { id: "audio.gainDown", title: "Gain −1 dB", group: "Audio", keys: ["["], scope: "audio" },
  // workspaces
  { id: "ws.edit", title: "Edit workspace", group: "Workspace", keys: ["shift+1"] },
  { id: "ws.color", title: "Color workspace", group: "Workspace", keys: ["shift+2"] },
  { id: "ws.audio", title: "Audio workspace", group: "Workspace", keys: ["shift+3"] },
  { id: "ws.effects", title: "Effects workspace", group: "Workspace", keys: ["shift+4"] },
  { id: "ws.graphics", title: "Graphics workspace", group: "Workspace", keys: ["shift+5"] },
  { id: "ws.maximize", title: "Maximize panel", group: "Workspace", keys: ["`"] },
  { id: "ws.palette", title: "Command palette", group: "Workspace", keys: ["mod+shift+p"] },
  { id: "ws.shortcuts", title: "Keyboard shortcuts", group: "Workspace", keys: ["mod+alt+k"] },
  // file
  { id: "file.save", title: "Save", group: "File", keys: ["mod+s"] },
  { id: "file.import", title: "Import media", group: "File", keys: ["mod+i"] },
  { id: "file.export", title: "Export", group: "File", keys: ["mod+m"] },
  // color
  { id: "color.addSerial", title: "Add serial node", group: "Color", keys: ["alt+s"], scope: "color" },
  { id: "color.addParallel", title: "Add parallel node", group: "Color", keys: ["alt+p"], scope: "color" },
  { id: "color.addLayer", title: "Add layer node", group: "Color", keys: ["alt+l"], scope: "color" },
  { id: "color.bypass", title: "Bypass grade", group: "Color", keys: ["shift+d"], scope: "color" },
  { id: "color.grabStill", title: "Grab still", group: "Color", keys: ["mod+alt+g"], scope: "color" },
  { id: "color.wipe", title: "Compare wipe", group: "Color", keys: ["mod+w"], scope: "color" },
  // graphics
  { id: "gfx.keyframe", title: "Add keyframe", group: "Graphics", keys: ["alt+k"], scope: "graphics" },
  { id: "gfx.easyEase", title: "Easy ease", group: "Graphics", keys: ["f9"], scope: "graphics" },
  { id: "gfx.graph", title: "Graph editor", group: "Graphics", keys: ["shift+f3"], scope: "graphics" },
];

/** A set of user changes: command id → its keys (an empty list removes every key of that command). */
export type KeyOverrides = Record<string, string[]>;

/** Normalizes a combo: lower case, modifiers in one order ("mod+alt+shift+x"). */
export function normalizeCombo(combo: string): string {
  const plus = combo.endsWith("+");
  const parts = (plus ? combo.slice(0, -1) : combo).toLowerCase().split("+").map((p) => p.trim()).filter(Boolean);
  const key = plus ? "+" : parts.pop() ?? "";
  const mods = ["mod", "ctrl", "alt", "shift", "meta"].filter((m) => parts.includes(m));
  return [...mods, key].join("+");
}

/** The effective commands: defaults with overrides applied. */
export function effective(overrides: KeyOverrides = {}, commands: readonly KeyCommand[] = COMMANDS): KeyCommand[] {
  return commands.map((c) => (Object.prototype.hasOwnProperty.call(overrides, c.id) ? { ...c, keys: (overrides[c.id] ?? []).map(normalizeCombo) } : { ...c, keys: c.keys.map(normalizeCombo) }));
}

export interface Conflict { combo: string; commands: string[] }

/** Combos bound to two commands whose scopes overlap (global overlaps every scope). */
export function conflicts(map: readonly KeyCommand[]): Conflict[] {
  const by = new Map<string, KeyCommand[]>();
  for (const c of map) for (const k of c.keys) by.set(k, [...(by.get(k) ?? []), c]);
  const out: Conflict[] = [];
  for (const [combo, cs] of by) {
    const clash = cs.filter((a) => cs.some((b) => b !== a && (!a.scope || !b.scope || a.scope === b.scope || a.scope === "global" || b.scope === "global")));
    if (clash.length > 1) out.push({ combo, commands: clash.map((c) => c.id) });
  }
  return out;
}

/** Binds `combo` to a command: takes it away from commands in an overlapping scope; returns the new overrides. */
export function rebind(overrides: KeyOverrides, id: string, combo: string, replace = true, commands: readonly KeyCommand[] = COMMANDS): KeyOverrides {
  const k = normalizeCombo(combo);
  const map = effective(overrides, commands);
  const me = map.find((c) => c.id === id);
  if (!me) return overrides;
  const next: KeyOverrides = { ...overrides };
  for (const c of map) {
    if (c.id === id || !c.keys.includes(k)) continue;
    const overlap = !c.scope || !me.scope || c.scope === me.scope;
    if (overlap) next[c.id] = c.keys.filter((x) => x !== k);
  }
  next[id] = replace ? [k] : [...me.keys.filter((x) => x !== k), k];
  return next;
}

/** Back to the default keys of one command (or all when no id). */
export function resetKeys(overrides: KeyOverrides, id?: string): KeyOverrides {
  if (!id) return {};
  const next = { ...overrides };
  delete next[id];
  return next;
}

/** The combo of a key event ("mod" = Ctrl on Windows/Linux, ⌘ on Apple). */
export function comboOf(e: { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; shiftKey?: boolean }, apple = false): string {
  let key = e.key.toLowerCase();
  if (key === " ") key = "space";
  if (key === "esc") key = "escape";
  if (key === "del") key = "delete";
  const mods: string[] = [];
  if (apple ? e.metaKey : e.ctrlKey) mods.push("mod");
  if (apple && e.ctrlKey) mods.push("ctrl");
  if (e.altKey) mods.push("alt");
  // shifted symbols carry their own key ("+", "?"): keep shift only for letters, digits and named keys
  if (e.shiftKey && (key.length > 1 || /[a-z0-9]/.test(key))) mods.push("shift");
  if (!apple && e.metaKey) mods.push("meta");
  return normalizeCombo([...mods, key].join("+"));
}

/** The command for a key in a scope: a command of that scope wins over a global one. */
export function match(map: readonly KeyCommand[], combo: string, scope: KeyScope = "global"): KeyCommand | undefined {
  const k = normalizeCombo(combo);
  const hits = map.filter((c) => c.keys.includes(k));
  return hits.find((c) => c.scope === scope) ?? hits.find((c) => !c.scope || c.scope === "global");
}

/** Shortcut sheet rows grouped for a help dialog. */
export function sheet(map: readonly KeyCommand[]): { group: string; rows: KeyCommand[] }[] {
  const groups = new Map<string, KeyCommand[]>();
  for (const c of map) groups.set(c.group, [...(groups.get(c.group) ?? []), c]);
  return [...groups].map(([group, rows]) => ({ group, rows }));
}
