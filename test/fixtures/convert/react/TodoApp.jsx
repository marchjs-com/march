import React, { useState, useMemo, useEffect } from "react";
import clsx from "clsx";
import "./TodoApp.css";

// A todo list: add, toggle, filter, remove; remembers the list.
export default function TodoApp({ title = "Todos", initial = [] }) {
  const [todos, setTodos] = useState(() => initial);
  const [text, setText] = useState("");
  const [filter, setFilter] = useState("all");

  const visible = useMemo(() => {
    if (filter === "done") return todos.filter((t) => t.done);
    if (filter === "open") return todos.filter((t) => !t.done);
    return todos;
  }, [todos, filter]);
  const left = todos.filter((t) => !t.done).length;

  useEffect(() => {
    document.title = `${left} left`;
  }, [left]);

  function add(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setTodos((prev) => [...prev, { id: Date.now(), text: text.trim(), done: false }]);
    setText("");
  }
  const toggle = (id) => setTodos(todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  const remove = (id) => setTodos((prev) => prev.filter((t) => t.id !== id));

  return (
    <section className="todo-app">
      <h1>{title}</h1>
      <form onSubmit={add}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="What needs doing?" autoFocus />
        <button type="submit" disabled={!text.trim()}>Add</button>
      </form>
      {todos.length === 0 && <p className="empty">Nothing yet.</p>}
      <ul>
        {visible.map((todo) => (
          <li key={todo.id} className={clsx("todo", { done: todo.done })}>
            <label>
              <input type="checkbox" checked={todo.done} onChange={() => toggle(todo.id)} />
              {todo.text}
            </label>
            <button aria-label="Remove" onClick={() => remove(todo.id)}>×</button>
          </li>
        ))}
      </ul>
      <footer>
        <span>{left} {left === 1 ? "item" : "items"} left</span>
        {["all", "open", "done"].map((f) => (
          <button key={f} className={clsx({ active: filter === f })} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </footer>
    </section>
  );
}
