import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";

interface User { id: string; name: string; email: string; bio?: string }

async function fetchUser(id: string): Promise<User> {
  const res = await fetch(`/api/users/${id}`);
  if (!res.ok) throw new Error("not found");
  return res.json();
}
async function saveBio(input: { id: string; bio: string }): Promise<User> {
  const res = await fetch(`/api/users/${input.id}`, { method: "PATCH", body: JSON.stringify({ bio: input.bio }) });
  return res.json();
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      {children}
    </div>
  );
}

// A profile page: loads the user from the route, edits the bio, links back to the list.
export function UserProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: user, isLoading, error } = useQuery({ queryKey: ["user", id], queryFn: () => fetchUser(id!) });
  const { mutate: save, isPending } = useMutation({ mutationFn: saveBio });

  if (isLoading) return <p className="loading">Loading…</p>;
  if (error) return <p role="alert">Could not load the user.</p>;

  return (
    <article className="profile">
      <h1>{user?.name}</h1>
      <Field label="Email">
        <a href={`mailto:${user?.email}`}>{user?.email}</a>
      </Field>
      <Field label="Bio">
        <p>{user?.bio ?? "No bio yet."}</p>
      </Field>
      <button disabled={isPending} onClick={() => save({ id: id!, bio: "Hello!" })}>
        {isPending ? "Saving…" : "Say hello"}
      </button>
      <button onClick={() => navigate(-1)}>Back</button>
      <Link to="/users">All users</Link>
    </article>
  );
}
