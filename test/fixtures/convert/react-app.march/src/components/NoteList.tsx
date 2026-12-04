import { computed, Else, For, If } from "march";
import { useNotes, type Note } from "../notes";

interface Props {
  query: string;
  selected: number | null;
  onSelect: (id: number) => void;
}

export function NoteList(props: Props) {
  const notesApi = useNotes();
  const shown = computed(() => {
    const q = props.query.trim().toLowerCase();
    const hits = q ? notesApi.notes.filter((n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)) : notesApi.notes;
    return [...hits].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  });

  return (
    <If when={notesApi.notes.length === 0}><p class="empty">No notes yet.</p><Else><section class="note-list">
      <p class="count">{shown().length} of {notesApi.notes.length}</p>
      <ul>
        <For each={shown()} key="id">{(note) => <li>
            <button class={["note", { pinned: note().pinned, current: note().id === props.selected }]} onClick={() => props.onSelect(note().id)}>
              <If when={note().pinned}><span aria-hidden="true">📌 </span></If>
              {note().title}
            </button>
          </li>}</For>
      </ul>
      <If when={shown().length === 0}><p class="none">Nothing matches “{props.query}”.</p></If>
      <button class="add" onClick={() => props.onSelect(notesApi.add("Untitled"))}>New note</button>
    </section></Else></If>
  )
}
