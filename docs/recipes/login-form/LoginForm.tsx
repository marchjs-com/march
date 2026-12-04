// A sign-in form: one schema gives the fields, their labels, validation and types; <Form> draws them, shows each error
// under its field, keeps the button busy while signing in and puts a server error (fieldErrors) under the right field.
import { schema, type Infer } from "march/schema";
import { Form } from "march/ui";
import { t } from "march/i18n";

export const Credentials = schema({
  email: { type: "email", label: "Email", required: true },
  // PasswordInput: a show / hide button and autocomplete="current-password" (a sign-up form passes "new-password")
  password: { type: "password", label: "Password", required: true, minLength: 8 },
  remember: { type: "bool", label: "Keep me signed in" },
});
export type Credentials = Infer<typeof Credentials>;

export interface LoginFormProps {
  /** Signs in; throws `{ fieldErrors: { password: "Wrong password" } }` to show a message under a field. */
  signIn: (values: Credentials) => Promise<void>;
  /** After a successful sign-in (navigate somewhere). */
  onDone?: () => void;
}

export default function LoginForm(props: LoginFormProps) {
  return <Form
    schema={Credentials}
    submitLabel={t`Sign in`}
    busyLabel={t`Signing in…`}
    onSubmit={async (values: Credentials) => {
      await props.signIn(values);
      props.onDone?.();
    }}
  />;
}
