import { useMemo } from "react";
import clsx from "clsx";
import { useNotes, type Note } from "../notes";

interface Props {
  query: string;
  selected: number | null;
  onSelect: (id: number) => void;
}

export function NoteList({ query, selected, onSelect }: Props) {
  const { notes, add } = useNotes();
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const hits = q ? notes.filter((n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)) : notes;
    return [...hits].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [notes, query]);

  if (notes.length === 0) return <p className="empty">No notes yet.</p>;

  return (
    <section className="note-list">
      <p className="count">{shown.length} of {notes.length}</p>
      <ul>
        {shown.map((note: Note) => (
          <li key={note.id}>
            <button className={clsx("note", { pinned: note.pinned, current: note.id === selected })} onClick={() => onSelect(note.id)}>
              {note.pinned && <span aria-hidden="true">📌 </span>}
              {note.title}
            </button>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="none">Nothing matches “{query}”.</p>}
      <button className="add" onClick={() => onSelect(add("Untitled"))}>New note</button>
    </section>
  );
}
