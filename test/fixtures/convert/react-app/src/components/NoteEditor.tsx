import { useEffect, useState } from "react";
import { useNotes } from "../notes";

interface Props { id: number; onClose: () => void }

export function NoteEditor({ id, onClose }: Props) {
  const { notes, update, remove } = useNotes();
  const note = notes.find((n) => n.id === id);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 1500);
    return () => clearTimeout(timer);
  }, [saved]);

  if (!note) return <p role="alert">This note is gone.</p>;

  const change = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    update(id, { [e.target.name]: e.target.value });
    setSaved(true);
  };

  return (
    <form className="editor" onSubmit={(e) => { e.preventDefault(); onClose(); }}>
      <label>
        Title
        <input name="title" value={note.title} onChange={change} />
      </label>
      <label>
        Text
        <textarea name="body" rows={6} value={note.body} onChange={change} />
      </label>
      <label className="pin">
        <input type="checkbox" checked={note.pinned} onChange={(e) => update(id, { pinned: e.target.checked })} />
        Pinned
      </label>
      <footer>
        {saved && <span className="saved">Saved</span>}
        <button type="button" className="danger" onClick={() => { remove(id); onClose(); }}>Delete</button>
        <button type="submit">Done</button>
      </footer>
    </form>
  );
}
