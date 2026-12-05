import { computed, effect, Else, If, onCleanup } from "march";
import { useNotes } from "../notes";

interface Props { id: number; onClose: () => void }

export function NoteEditor(props: Props) {
  const notesApi = useNotes();
  const note = computed(() => notesApi.notes.find((n) => n.id === props.id));
  let $saved = false;

  effect(() => {
    if (!$saved) return;
    const timer = setTimeout(() => ($saved = false), 1500);
    onCleanup(() => clearTimeout(timer))
  })

  const change = (e: Event & { currentTarget: HTMLInputElement | HTMLTextAreaElement }) => {
    notesApi.update(props.id, { [e.currentTarget.name]: e.currentTarget.value });
    $saved = true;
  };

  return (
    <If when={!note()}><p role="alert">This note is gone.</p><Else><form class="editor" onSubmit={(e: SubmitEvent) => { e.preventDefault(); props.onClose(); }}>
      <label>
        Title
        <input name="title" value={note()?.title} onInput={change} />
      </label>
      <label>
        Text
        <textarea name="body" rows={6} value={note()?.body} onInput={change} />
      </label>
      <label class="pin">
        <input type="checkbox" checked={note()?.pinned} onChange={(e: Event) => notesApi.update(props.id, { pinned: (e.currentTarget as HTMLInputElement).checked })} />
        Pinned
      </label>
      <footer>
        <If when={$saved}><span class="saved">Saved</span></If>
        <button type="button" class="danger" onClick={() => { notesApi.remove(props.id); props.onClose(); }}>Delete</button>
        <button type="submit">Done</button>
      </footer>
    </form></Else></If>
  )
}
