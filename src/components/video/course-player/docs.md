# CoursePlayer

The lesson player of an online course. A `VideoPlayer` (march/player) with a side column of three views on a Segmented
switch:

- **Lessons**: EpisodeList in lessons mode (a section picker, a completed tick per lesson, the one playing marked);
- **Notes**: "Add note at 4:12" keeps the moment you *started typing*, Enter adds it; a press on a note's time seeks
  there; notes are kept in local storage and also sit on the Seekbar as marks;
- **Transcript**: TranscriptView following the video (every word seeks), for lessons with a `transcript` file.

A lesson completes at 90 % of its length (or at its end), the course bar over the views fills, and the next lesson
starts at the end. The first lesson not completed plays first.

```tsx
<CoursePlayer sections={[
    { id: "temel", title: "Temeller", items: [
      { id: "l1", title: "Sinyaller", src: "/l1.webm", duration: 412, transcript: "/l1.tr.vtt" },
      { id: "l2", title: "Etkiler", src: "/l2.webm", duration: 538 },
    ] },
  ]}
  completed={done} onComplete={(l) => save(l.id)} onNotesChange={(notes) => sync(notes)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `sections` | `{ id, title, items: CourseLesson[] }[]` | — | a CourseLesson is an EpisodeList `Episode` plus `src`, `poster`, `transcript` (caption file URL), `tracks`, `chapters` |
| `lesson` | id | first not completed | `onLessonChange(lesson)` on every start |
| `completed` | ids | — | merged with the lessons completed here; `onComplete(lesson)` |
| `completeAt` | 0–1 | `0.9` | share of a lesson that completes it |
| `autoNext` | boolean | `true` | the next lesson at the end |
| `notes` | `{ id, lesson, time, text }[]` | stored | `onNotesChange(notes)` after every change |
| `notesKey` | key or `false` | `"m-course-notes"` | local storage of the notes |
| `view` | lessons, notes, transcript | lessons | the view shown first |
| `parts` | `{ lessons, notes, transcript, progress }` | all `true` | turn a part off (one view left: no switch) |
| `player` | VideoPlayer props | — | anything else for the VideoPlayer |
| `labels` | `{ lessons, notes, transcript, views, addNote(time), notePlaceholder, noNotes, removeNote, progress(done, total) }` | `t` texts | every text |
| `motion` | boolean | `true` | `false` (or reduced motion): no movement |
| `class` | class | — | parts: `m-cp-video`, `m-cp-side`, `m-cp-course`, `m-cp-course-bar`, `m-cp-views`, `m-cp-view`, `m-cp-lessons`, `m-cp-notes`, `m-cp-note-field`, `m-cp-note-btn`, `m-cp-note`, `m-cp-note-time`, `m-cp-note-remove`, `m-cp-transcript` |

## Accessibility

The views switch is a labelled radio group (Segmented). Lessons keep EpisodeList's keyboard (arrows, Enter) and say
"completed" for done lessons. The note field is labelled; Enter adds, Shift+Enter is a new line. Every note's time is a
button that seeks; remove buttons are labelled. The course bar is decorative: its heading says "2 of 12 lessons
complete". The transcript keeps TranscriptView's keyboard and search. RTL: the columns mirror.
