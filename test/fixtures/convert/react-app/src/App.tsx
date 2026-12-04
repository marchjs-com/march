import { useState } from "react";
import { NotesProvider } from "./notes";
import { NoteList } from "./components/NoteList";
import { NoteEditor } from "./components/NoteEditor";
import { SearchBox } from "./components/SearchBox";

// Notes: search, list, edit. The selected note is kept here; the notes themselves in NotesProvider.
export function App() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<number | null>(null);

  return (
    <NotesProvider>
      <main className="notes-app">
        <header>
          <h1>Notes</h1>
          <SearchBox value={query} onChange={setQuery} />
        </header>
        <NoteList query={query} selected={selected} onSelect={setSelected} />
        {selected !== null ? <NoteEditor id={selected} onClose={() => setSelected(null)} /> : <p className="hint">Pick a note to edit it.</p>}
      </main>
    </NotesProvider>
  );
}
