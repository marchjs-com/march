// SourceControl › what the panel's shell shares with its lazy parts (dialogs, history, branches, stashes): the state and
// the actions, as one object. Types only, plus two tiny helpers, so importing it costs nothing.
import type { Accessor } from "../../../core/reactive.ts";
import type { Repo, LogEntry, BranchInfo, StashEntry, MergeOutcome } from "../../../git/repo.ts";
import type { RemoteOptions, Progress } from "../../../git/remote.ts";
import type { TokenStore, SavedToken } from "../../../git/github.ts";
import type { ClassProp } from "../../../ui/util.ts";

export type SourceControlView = "changes" | "history" | "branches" | "stashes";
export interface SourceControlLabels {
  changes?: string; history?: string; branches?: string; stashes?: string;
  message?: string; commit?: string; commitPush?: string; amend?: string;
  staged?: string; unstaged?: string; conflicts?: string; noChanges?: string; noRepo?: string;
  init?: string; clone?: string; sync?: string; fetch?: string; pull?: string; push?: string;
}
export interface SourceControlProps {
  /** The repository (march/git `openRepo` / `initRepo` / `clone`). Without one the panel offers "Initialize" and "Clone" (needs `onInit` / `onClone`). @tr Depo (march/git `openRepo` / `initRepo` / `clone`). Yoksa panel "Başlat" ve "Klonla" sunar (`onInit` / `onClone` gerekir). */
  repo?: Accessor<Repo | null | undefined> | Repo | null | undefined;
  /** Makes a new repository here (the host calls initRepo on its file system). @tr Burada yeni bir depo oluşturur (barındıran kendi dosya sisteminde initRepo çağırır). */
  onInit?: (() => Promise<unknown> | unknown) | undefined;
  /** Clones a URL here (the host calls march/git `clone` with the options it gets). @tr Bir adresi buraya klonlar (barındıran aldığı seçeneklerle march/git `clone` çağırır). */
  onClone?: ((url: string, o: RemoteOptions & { branch?: string | undefined; depth?: number | undefined }) => Promise<unknown>) | undefined;
  /** Where tokens are kept (march/vault, unlocked by the host). Without it the user is asked on every sign-in. @tr Belirteçlerin tutulduğu yer (march/vault, barındıranca açılmış). Yoksa her girişte kullanıcıya sorulur. */
  vault?: TokenStore | undefined;
  /** CORS proxy for github.com's git endpoints in a page (march/git `GITHUB_PROXY`). @tr Sayfada github.com'un git uçları için CORS vekili (march/git `GITHUB_PROXY`). */
  corsProxy?: string | undefined;
  /** An OAuth app's client id for "Sign in with GitHub" (device flow); without it the user pastes a token. @tr "GitHub ile giriş" (cihaz akışı) için bir OAuth uygulamasının istemci kimliği; yoksa kullanıcı bir belirteç yapıştırır. */
  githubClientId?: string | undefined;
  /** Author of new commits (else the repository's user.name / user.email; asked once when missing). @tr Yeni commit'lerin yazarı (yoksa deponun user.name / user.email değeri; eksikse bir kez sorulur). */
  author?: { name: string; email: string } | undefined;
  /** Opens a file in the editor (a row's "Open file"). @tr Bir dosyayı düzenleyicide açar (satırın "Dosyayı aç" eylemi). */
  onOpenFile?: ((path: string) => void) | undefined;
  /** Shows a diff in the host's editor (else it opens inline in the list). @tr Farkı barındıranın düzenleyicisinde gösterir (yoksa listede satır içinde açılır). */
  onOpenDiff?: ((o: { title: string; path: string; left: string; right: string }) => void) | undefined;
  /** After a checkout, pull, merge or stash changed files (the host re-reads its tree / open editors). @tr Bir checkout, pull, merge ya da stash dosyaları değiştirdikten sonra (barındıran ağacını / açık düzenleyicileri yeniden okur). */
  onFilesChanged?: (() => void) | undefined;
  /** The sections shown, in order (default all four). @tr Gösterilen bölümler, sırayla (varsayılan dördü de). */
  views?: readonly SourceControlView[] | undefined;
  /** The section shown first. @tr İlk gösterilen bölüm. */
  view?: SourceControlView | undefined;
  /** Rows enter and diffs open with motion (default true; reduced motion is always honoured). @tr Satırlar ve farklar hareketle açılır (varsayılan true; azaltılmış hareket her zaman dikkate alınır). */
  motion?: boolean | undefined;
  /** How many commits the history loads at first (default 200; "Load more" adds as many). @tr Geçmişin ilk yüklediği commit sayısı (varsayılan 200; "Daha fazla" bir o kadar ekler). */
  historyLimit?: number | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: SourceControlLabels | undefined;
  /** Height of the panel (CSS length; default fills its parent). @tr Panelin yüksekliği (CSS uzunluğu; varsayılan ebeveynini doldurur). */
  height?: string | undefined;
  /** Extra classes on the root (`m-scm`). @tr Köke (`m-scm`) eklenen ek sınıflar. */
  class?: ClassProp;
}

interface Sig<T> { (): T; set(v: T): T }
type Run = <T>(label: string, fn: (r: Repo) => Promise<T>, o?: { filesChanged?: boolean }) => Promise<T | undefined>;
export interface Ctx {
  props: SourceControlProps;
  L: SourceControlLabels;
  repoOf(): Repo | null;
  run: Run;
  busy: Sig<string | null>;
  progress: Sig<Progress | null>;
  tab: Sig<SourceControlView>;
  /** The commit open in the history. */
  selected: Sig<string | null>;
  enter(el: Element): Element;
  outcome(o: MergeOutcome | undefined, what: string): void;
  notify(msg: unknown, kind?: "info" | "success" | "warn" | "danger", o?: { timeout?: number; action?: { label: string; run: () => unknown } }): void;
  confirm(o: { title: string; message?: string; ok: string; danger?: boolean }): Promise<boolean>;
  remoteOpts(): RemoteOptions;
  current: Accessor<BranchInfo | undefined>;
  branchList: Accessor<BranchInfo[]>;
  stashes: Accessor<StashEntry[]>;
  tags: Accessor<{ name: string; oid: string; message?: string | undefined }[]>;
  remotes: Accessor<{ name: string; url: string }[]>;
  log: Accessor<LogEntry[]>;
  limit: Sig<number>;
  doPush(force?: boolean): Promise<void>;
  doPull(rebase?: boolean): Promise<void>;
  doFetch(): Promise<void>;
  /** Keeps a token for a host: in the vault when the panel has one, else in memory while it lives. */
  keepToken(host: string, s: SavedToken): Promise<void>;
  /** The token kept for a host (memory first, then the vault). */
  tokenFor(host: string): Promise<SavedToken | undefined>;
}

export const STATUS_LETTER: Record<string, string> = { added: "A", modified: "M", deleted: "D", untracked: "U", conflicted: "!", renamed: "R" };
export const split = (p: string): { name: string; dir: string } => { const i = p.lastIndexOf("/"); return { name: p.slice(i + 1), dir: i < 0 ? "" : p.slice(0, i) }; };
