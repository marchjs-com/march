// Access control helpers. The app tells March who is signed in; UI asks `can("perm")`.
// The server is always the real authority — these helpers only decide what to SHOW (unauthorized buttons disappear).
//
//   setAccess({ user: { id, name }, roles: ["admin"], perms: ["users.edit"], methods: ["password"] })
//   can("users.edit")   hasRole("admin")   role()   <Can perm="users.edit" fallback={…}>…</Can>
//   <Gate method="phone" fallback={(why) => <p>Sign in with phone</p>}>…</Gate>   (sign-in method gate)
import { signal } from "../core/reactive.ts";

/** Augment to type permission, role and method names:
 *  `declare module "march/data" { interface AccessRegister { perms: "users.edit" | "users.view"; roles: "admin" } }` */
export interface AccessRegister {}
type Reg<K extends string> = AccessRegister extends Record<K, infer V extends string> ? V : string;
/** Permission name (`string` unless narrowed through `AccessRegister`). "*" grants all. */
export type Perm = Reg<"perms"> | "*";
export type RoleName = Reg<"roles">;
export type Method = Reg<"methods">;

export interface AccessUser { id?: unknown; name?: unknown; [key: string]: unknown }
export interface AccessState {
  readonly user: AccessUser | null;
  readonly roles: readonly string[];
  readonly perms: readonly string[];
  readonly methods: readonly string[];
  readonly meta: Readonly<Record<string, unknown>>;
}
export interface AccessInput {
  user?: AccessUser | null;
  roles?: Iterable<RoleName> | null;
  perms?: Iterable<Perm> | null;
  methods?: Iterable<Method> | null;
  meta?: Record<string, unknown>;
}
/** A permission requirement: one name, any of several, or a predicate over the access state. */
export type PermCheck = Perm | readonly Perm[] | ((access: AccessState) => unknown) | null | undefined | "";
export type Denial = "auth" | "method" | "role" | "perm";
export interface Requirement {
  perm?: PermCheck;
  role?: RoleName | readonly RoleName[] | null | undefined;
  method?: Method | readonly Method[] | null | undefined;
  auth?: boolean | null | undefined;
}

const EMPTY: AccessState = Object.freeze({ user: null, roles: [], perms: [], methods: [], meta: {} });
const state = signal<AccessState>(EMPTY, { name: "access" });

/** Replace the whole access state (call after sign-in, sign-out or a token refresh); null signs out. Not a merge. */
export function setAccess(v: AccessInput | null | undefined): void {
  state.set(v ? Object.freeze({ ...EMPTY, ...v, roles: [...(v.roles ?? [])], perms: [...(v.perms ?? [])], methods: [...(v.methods ?? [])] }) : EMPTY);
}
/** The current access state (user, roles, perms, methods, meta; reactive): what `setAccess()` last set, or empty. */
export const access = (): AccessState => state();
/** Is a user signed in (is `user` set in the access state)? Reactive. */
export const signedIn = (): boolean => !!state().user;
/** The first (primary) role of the signed-in person, or null. Reactive. */
export const role = (): string | null => state().roles[0] ?? null;
/** Does the user hold the role (or any of the roles, when an array)? Reactive. */
export const hasRole = (r: RoleName | readonly RoleName[]): boolean => ([] as string[]).concat(r).some((x) => state().roles.includes(x));
/** Did the user sign in with the method (or any of the methods, when an array): password, otp, passkey …? Reactive. */
export const hasMethod = (m: Method | readonly Method[]): boolean => ([] as string[]).concat(m).some((x) => state().methods.includes(x));

/**
 * Permission check (reactive). `perm`: string, array (any of), or predicate `(access) => boolean`. "*" grants all.
 * Empty/undefined perm → true.
 */
export function can(perm?: PermCheck): boolean {
  if (perm == null || perm === "" || (Array.isArray(perm) && !perm.length)) return true;
  const a = state();
  if (typeof perm === "function") return !!perm(a);
  return a.perms.includes("*") || ([] as string[]).concat(perm).some((p) => a.perms.includes(p));
}

/**
 * Why a requirement fails, checked in this order: "auth" (nobody signed in), "method", "role", "perm"; null when it is
 * allowed. Any of method/role/perm implies sign-in unless `auth: false`.
 */
export function denied(req: Requirement = {}): Denial | null {
  const a = state();
  if (req.auth !== false && (req.method || req.role || req.perm || req.auth) && !a.user) return "auth";
  if (req.method && !hasMethod(req.method)) return "method";
  if (req.role && !hasRole(req.role)) return "role";
  if (req.perm && !can(req.perm)) return "perm";
  return null;
}

const val = (v: unknown): unknown => (typeof v === "function" && !v.length ? (v as () => unknown)() : v);
export interface CanProps {
  /** The permission needed (a name, any of several, or a check); children show only when it is granted. @tr Gereken izin (bir ad, birkaçından biri ya da bir denetim); yalnız izin varsa children gösterilir. */
  perm?: PermCheck;
  /** The role needed (one, or any of several). @tr Gereken rol (bir tane ya da birkaçından biri). */
  role?: Requirement["role"];
  /** The sign-in method needed (one, or any of several). @tr Gereken oturum açma yöntemi (bir tane ya da birkaçından biri). */
  method?: Requirement["method"];
  /** Shown instead of the children when not allowed. @tr İzin yokken children yerine gösterilir. */
  fallback?: unknown;
  /** Content shown when allowed. @tr İzin varken gösterilen içerik. */
  children?: unknown;
}
/**
 * Render children only when the signed-in person meets every given requirement (perm, role, method); otherwise the
 * `fallback`, or nothing. For parts of a screen; use `Gate` for whole screens.
 */
export function Can(props: CanProps): () => unknown {
  return () => (denied({ perm: props.perm, role: props.role, method: props.method }) ? val(props.fallback) ?? null : props.children);
}
export interface GateProps extends CanProps {
  /** `true` requires a signed-in user; `false` skips the sign-in check. @tr `true` oturum açmış kullanıcı ister; `false` oturum denetimini atlar. */
  auth?: boolean;
  /** Content, or `(reason, requirement) => content`. @tr İçerik ya da `(reason, requirement) => content`. */
  fallback?: unknown;
}
/**
 * Like <Can>, but meant for whole screens: `fallback(reason, requirement)` explains what is missing
 * (e.g. "this screen needs phone sign-in"). Props: perm, role, method, auth.
 */
export function Gate(props: GateProps): () => unknown {
  return () => {
    const req: Requirement = { perm: props.perm, role: props.role, method: props.method, auth: props.auth };
    const why = denied(req);
    if (!why) return props.children;
    return typeof props.fallback === "function" ? (props.fallback as (why: Denial, req: Requirement) => unknown)(why, req) : props.fallback ?? null;
  };
}
