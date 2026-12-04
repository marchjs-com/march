# Login form

> Task: "Add a sign-in page with email, password and remember me; show validation and server errors."

One `schema()` describes the fields; `<Form>` draws them with labels, the right inputs (`PasswordInput` with a show
button and `autocomplete="current-password"`), validation on blur, a busy submit button and focus on the first invalid
field. Throw `{ fieldErrors: { field: message } }` from `onSubmit` and each message appears under its field.

<!-- code: LoginForm.tsx -->

The page: the request goes through an `Api` class from `march/net` (never `fetch`), a 401 becomes a message under the
password, a success hands the session to `setAccess()` (so `can()` and `<Can>` follow the user) and goes home.

<!-- code: SignInPage.tsx -->

Checked by this test (the form alone, then the page against a mocked API and an in-memory router):

<!-- code: login-form.test.js -->

Notes
- Do not build the inputs by hand (`<input type="password">`): `<Form>` gives labels, ARIA wiring, error regions and focus.
- Sign-up: the same schema shape with `autocomplete: "new-password"` on the password field (field keys that are not
  schema keys go to the input).
- Every text is yours to change: `label` per field, `submitLabel`, `busyLabel`, the messages you throw.
- Permissions shown with `can()` only change what is drawn; the server still checks every request.
