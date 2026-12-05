// march convert (react → March): 2 notes to check
//   line 17: setQuery is passed on as a value: it became $query.set (a caller that passes an updater function needs $query.update) [react/state-useState]
//   line 19: setSelected is passed on as a value: it became $selected.set (a caller that passes an updater function needs $selected.update) [react/state-useState]
import { Else, If } from "march";
import { NotesProvider } from "./notes";
import { NoteList } from "./components/NoteList";
import { NoteEditor } from "./components/NoteEditor";
import { SearchBox } from "./components/SearchBox";

// Notes: search, list, edit. The selected note is kept here; the notes themselves in NotesProvider.
export function App() {
  let $query = "";
  let $selected = null as number | null;

  return (
    <NotesProvider>
      <main class="notes-app">
        <header>
          <h1>Notes</h1>
          <SearchBox value={$query} onChange={$query.set} />
        </header>
        <NoteList query={$query} selected={$selected} onSelect={$selected.set} />
        <If when={$selected !== null}><NoteEditor id={$selected!} onClose={() => ($selected = null)} /><Else><p class="hint">Pick a note to edit it.</p></Else></If>
      </main>
    </NotesProvider>
  );
}
