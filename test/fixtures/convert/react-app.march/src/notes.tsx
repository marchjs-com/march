import { context, useContext } from "march";

export interface Note { id: number; title: string; body: string; pinned: boolean }

interface NotesApi {
  notes: Note[];
  add: (title: string) => number;
  update: (id: number, patch: Partial<Note>) => void;
  remove: (id: number) => void;
}

const NotesContext = context<NotesApi | null>(null);

const SEED: Note[] = [
  { id: 1, title: "Groceries", body: "Milk, bread, apples", pinned: true },
  { id: 2, title: "Ideas", body: "A tiny framework", pinned: false },
  { id: 3, title: "Books", body: "Read more", pinned: false },
];

export function NotesProvider(props: { children?: unknown }) {
  let $notes = SEED as Note[];
  const add = (title: string) => {
    const id = Math.max(0, ...$notes.map((n) => n.id)) + 1;
    $notes.update((prev) => [...prev, { id, title, body: "", pinned: false }]);
    return id;
  };
  const update = (id: number, patch: Partial<Note>) => $notes.update((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  const remove = (id: number) => $notes.update((prev) => prev.filter((n) => n.id !== id));
  return <NotesContext.Provider value={{ get notes() { return $notes }, add, update, remove }}>{props.children}</NotesContext.Provider>;
}

export function useNotes(): NotesApi {
  const ctx = useContext(NotesContext);
  if (!ctx) throw new Error("useNotes needs a NotesProvider");
  return ctx;
}
