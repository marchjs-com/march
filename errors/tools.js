// CLI and tool codes (M6xxx): wrong usage, sessions, edits, migrations, sandbox. See catalog.js for the entry shape.
export const TOOLS = {
  M6001: {
    title: "Wrong command usage", severity: "error", since: "0.3",
    what: "A march command got an unknown option value or is missing an argument.",
    why: "A command that guesses would do something else than asked; it stops and prints the usage instead (exit code 2).",
    fix: "Run the command without arguments (or march with no command) to see its usage, and pass the arguments it lists.",
    bad: "march check --only typos", good: "march check --only types,lint",
  },
  M6010: {
    title: "Session already active", severity: "error", since: "0.3",
    what: "march session start was run while a session is active.",
    why: "One session at a time keeps undo simple: every step belongs to exactly one session.",
    fix: "End the active one (march session end) or keep working in it.",
    bad: "march session start a && march session start b", good: "march session end && march session start b",
  },
  M6011: {
    title: "No active session", severity: "error", since: "0.3",
    what: "A session command (undo, checkpoint, diff) was run without an active session.",
    why: "There is no snapshot to go back to or compare with.",
    fix: "Start one before the work you may want to undo: march session start [name].",
    bad: "march session undo", good: "march session start fix-login\n… edits …\nmarch session undo",
  },
  M6012: {
    title: "Undo would lose a later change", severity: "error", since: "0.3",
    what: "A file the step changed was changed again afterwards, so undoing the step would overwrite that newer change.",
    why: "Undo never throws away work silently.",
    fix: "Record the newer change first (march session checkpoint), then undo step by step; or pass --force to discard it.",
    bad: "march fix; (edit the same file by hand); march session undo --force", good: "march fix; (edit); march session checkpoint; march session undo",
  },
};
