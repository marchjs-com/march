// The login form recipe, checked: validation, the values signIn receives, a server error under its field.
// Language-independent: invalid fields are read from aria-invalid, not from the (translated) messages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderTest } from "march/testing";
import { h } from "march";

installDom();
const { default: LoginForm } = await import("./LoginForm.tsx");
const invalid = (s) => s.all("[aria-invalid=true]").map((el) => el.getAttribute("name"));

test("login form: required fields, a short password, then the values reach signIn", async () => {
  const calls = [];
  let done = 0;
  const s = renderTest(() => h(LoginForm, { signIn: async (v) => { calls.push(v); }, onDone: () => done++ }));
  await s.wait(() => s.sees("Sign in"));
  await s.submit();
  await s.wait(() => invalid(s).length === 2);
  assert.deepEqual(invalid(s), ["email", "password"]);
  await s.type("email", "ada@example.com");
  await s.type("password", "short");
  await s.submit();
  await s.wait(() => invalid(s).join() === "password");
  assert.equal(calls.length, 0);
  await s.type("password", "correct horse");
  await s.submit();
  await s.wait(() => done === 1);
  assert.deepEqual(calls, [{ email: "ada@example.com", password: "correct horse", remember: false }]);
  s.dispose();
});

test("login form: a server error shows under the field it names", async () => {
  const wrong = Object.assign(new Error("Sign-in failed"), { fieldErrors: { password: "Wrong password" } });
  let done = 0;
  const s = renderTest(() => h(LoginForm, { signIn: async () => { throw wrong; }, onDone: () => done++ }));
  await s.wait(() => s.sees("Sign in"));
  await s.type("email", "ada@example.com");
  await s.type("password", "correct horse");
  await s.submit();
  await s.wait(() => s.sees("Wrong password"));
  assert.deepEqual(invalid(s), ["password"]);
  assert.equal(done, 0, "onDone only after a successful sign-in");
  s.dispose();
});

test("sign-in page: the Api class posts the values; 401 shows under the password, a success sets the access", async () => {
  const { default: SignInPage } = await import("./SignInPage.tsx");
  const { can, setAccess } = await import("march/data");
  const { createRouter, memoryHistory, path } = await import("march/router");
  // the app's router, kept in memory: the test watches where a success goes
  createRouter({ routes: { "/": () => h("p", {}, "Home"), "/sign-in": SignInPage }, history: memoryHistory("/sign-in") });
  setAccess(null);
  const s = renderTest(() => h(SignInPage, {}), { mock: {
    "POST /api/auth/sign-in": ({ body }) => (body.password === "correct horse"
      ? { user: { id: "1", name: "Ada" }, roles: ["admin"], perms: ["users.edit"] }
      : { status: 401, body: { message: "Unauthorized" } }),
  } });
  await s.wait(() => s.sees("Sign in"));
  await s.type("email", "ada@example.com");
  await s.type("password", "wrong horse");
  await s.submit();
  await s.wait(() => invalid(s).join() === "password");
  assert.ok(!can("users.edit"));
  await s.type("password", "correct horse");
  await s.submit();
  await s.wait(() => path() === "/");
  assert.ok(can("users.edit"), "the session's permissions are set before the page changes");
  assert.deepEqual(s.fetchCalls().map((c) => `${c.method} ${c.url}`), ["POST /api/auth/sign-in", "POST /api/auth/sign-in"]);
  assert.equal(s.fetchCalls()[1].body.email, "ada@example.com");
  s.dispose();
  setAccess(null);
});
