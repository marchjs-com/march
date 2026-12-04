// The sign-in page (src/pages/sign-in.tsx): the request goes through an Api class (never fetch), a 401 becomes a message
// under the password field, a success hands the user to access control and goes home.
import { Api, api } from "march/net";
import { AppError } from "march/errors";
import { setAccess } from "march/data";
import { navigate } from "march/router";
import { t } from "march/i18n";
import LoginForm, { type Credentials } from "./LoginForm.tsx";

interface Session { user: { id: string; name: string }; roles: string[]; perms: string[] }

class AuthApi extends Api {
  override base = "/api/auth";
  signIn = this.post<Session, Credentials>("/sign-in");
}
const auth = api(AuthApi);

export const head = { title: "Sign in" };

export default function SignInPage() {
  return <LoginForm
    signIn={async (values) => {
      try {
        const session = await auth.signIn(values);
        setAccess({ user: session.user, roles: session.roles, perms: session.perms });
      } catch (e) {
        if (e instanceof AppError && e.status === 401) throw { fieldErrors: { password: t`Wrong email or password` } };
        throw e; // anything else: the form shows it above the button
      }
    }}
    onDone={() => navigate("/")}
  />;
}
