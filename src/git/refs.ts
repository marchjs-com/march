// march/git — refs (HEAD, branches, tags, remote-tracking refs; loose files and packed-refs), reflogs, and .git/config.
import { text } from "./bytes.ts";
import { type FileSystem, join, dirname, tryRead } from "./fs.ts";
import { formatPerson, type Person } from "./objects.ts";

export class Refs {
  readonly fs: FileSystem;
  readonly gitdir: string;
  constructor(fs: FileSystem, gitdir: string) { this.fs = fs; this.gitdir = gitdir; }
  private async packed(): Promise<Map<string, string>> {
    const m = new Map<string, string>(), b = await tryRead(this.fs, join(this.gitdir, "packed-refs"));
    if (b) for (const line of text(b).split("\n")) {
      if (!line || line[0] === "#" || line[0] === "^") continue;
      const [oid, name] = line.split(" "); m.set(name!, oid!);
    }
    return m;
  }
  /** The raw content of a ref: an oid, or "ref: refs/heads/x" for a symbolic ref; undefined when missing. */
  async raw(name: string): Promise<string | undefined> {
    const b = await tryRead(this.fs, join(this.gitdir, name));
    if (b) return text(b).trim();
    return (await this.packed()).get(name);
  }
  /** Resolves a ref name to an oid (following symbolic refs); undefined when it points nowhere (an unborn branch). */
  async resolve(name: string): Promise<string | undefined> {
    for (let i = 0; i < 10; i++) {
      const r = await this.raw(name);
      if (!r) return undefined;
      if (!r.startsWith("ref: ")) return r;
      name = r.slice(5);
    }
    return undefined;
  }
  /** Where HEAD points: the branch ref ("refs/heads/main") or undefined when detached. */
  async headTarget(): Promise<string | undefined> {
    const r = await this.raw("HEAD");
    return r?.startsWith("ref: ") ? r.slice(5) : undefined;
  }
  async write(name: string, oid: string, log?: { who: Person; message: string; old?: string | undefined }): Promise<void> {
    const p = join(this.gitdir, name);
    await this.fs.mkdir(dirname(p));
    await this.fs.writeFile(p, oid + "\n");
    if (log) await this.appendLog(name, log.old ?? "0".repeat(40), oid, log.who, log.message);
  }
  async writeSymbolic(name: string, target: string): Promise<void> { await this.fs.writeFile(join(this.gitdir, name), `ref: ${target}\n`); }
  async remove(name: string): Promise<void> {
    await this.fs.rm(join(this.gitdir, name));
    await this.fs.rm(join(this.gitdir, "logs", name));
    const packed = await this.packed();
    if (packed.delete(name)) await this.fs.writeFile(join(this.gitdir, "packed-refs"),
      "# pack-refs with: peeled fully-peeled sorted \n" + [...packed].map(([n, o]) => `${o} ${n}\n`).join(""));
  }
  /** Every ref under a prefix ("refs/heads/", "refs/tags/", "refs/remotes/origin/"), name → oid. */
  async list(prefix: string): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    for (const [n, o] of await this.packed()) if (n.startsWith(prefix)) out.set(n, o);
    const walk = async (dir: string) => {
      const abs = join(this.gitdir, dir);
      if (!(await this.fs.stat(abs))) return;
      for (const e of await this.fs.readdir(abs)) {
        const name = dir + "/" + e.name;
        if (e.type === "dir") await walk(name);
        else { const r = await this.raw(name); if (r && !r.startsWith("ref: ")) out.set(name, r); }
      }
    };
    await walk(prefix.replace(/\/$/, ""));
    return out;
  }
  async appendLog(name: string, old: string, oid: string, who: Person, message: string): Promise<void> {
    const p = join(this.gitdir, "logs", name), prev = await tryRead(this.fs, p);
    await this.fs.mkdir(dirname(p));
    await this.fs.writeFile(p, (prev ? text(prev) : "") + `${old} ${oid} ${formatPerson(who)}\t${message.split("\n")[0]}\n`);
  }
  async readLog(name: string): Promise<{ old: string; oid: string; message: string }[]> {
    const b = await tryRead(this.fs, join(this.gitdir, "logs", name));
    if (!b) return [];
    return text(b).split("\n").filter(Boolean).map((l) => { const [old = "", oid = ""] = l.split(" "); return { old, oid, message: l.slice(l.indexOf("\t") + 1) }; });
  }
  async writeLog(name: string, rows: { old: string; oid: string; line: string }[]): Promise<void> {
    await this.fs.writeFile(join(this.gitdir, "logs", name), rows.map((r) => r.line + "\n").join(""));
  }
  async rawLog(name: string): Promise<string[]> {
    const b = await tryRead(this.fs, join(this.gitdir, "logs", name));
    return b ? text(b).split("\n").filter(Boolean) : [];
  }
}

/** .git/config as sections: `config.get("remote.origin.url")`, `set`, `remove`, `sections("remote")`. */
export class Config {
  private lines: string[] = [];
  constructor(src = "") { this.lines = src.split(/\r?\n/); }
  private static key(section: string, sub?: string) { return sub === undefined ? `[${section}]` : `[${section} "${sub}"]`; }
  private static split(k: string): [string, string | undefined, string] {
    const a = k.indexOf("."), b = k.lastIndexOf(".");
    return a === b ? [k.slice(0, a), undefined, k.slice(a + 1)] : [k.slice(0, a), k.slice(a + 1, b), k.slice(b + 1)];
  }
  private find(section: string, sub?: string): [number, number] {
    const head = Config.key(section, sub).toLowerCase();
    const s = this.lines.findIndex((l) => l.trim().toLowerCase().replace(/\s+"/, ' "') === head);
    if (s < 0) return [-1, -1];
    let e = s + 1; while (e < this.lines.length && !this.lines[e]!.trim().startsWith("[")) e++;
    return [s, e];
  }
  getAll(k: string): string[] {
    const [sec, sub, name] = Config.split(k), [s, e] = this.find(sec, sub), out: string[] = [];
    for (let i = s + 1; s >= 0 && i < e; i++) {
      const m = /^\s*([\w-]+)\s*=\s*(.*?)\s*$/.exec(this.lines[i]!);
      if (m && m[1]!.toLowerCase() === name.toLowerCase()) out.push(m[2]!.replace(/^"(.*)"$/, "$1"));
    }
    return out;
  }
  get(k: string): string | undefined { const a = this.getAll(k); return a[a.length - 1]; }
  set(k: string, value: string | undefined): void {
    const [sec, sub, name] = Config.split(k); let [s, e] = this.find(sec, sub);
    for (let i = e - 1; s >= 0 && i > s; i--) if (new RegExp(`^\\s*${name}\\s*=`, "i").test(this.lines[i]!)) this.lines.splice(i, 1), e--;
    if (value === undefined) return;
    if (s < 0) { if (this.lines.length && this.lines[this.lines.length - 1] === "") this.lines.pop(); this.lines.push(Config.key(sec, sub)); e = this.lines.length; this.lines.push(""); }
    let at = e; while (at > s + 1 && this.lines[at - 1]!.trim() === "") at--;
    this.lines.splice(at, 0, `\t${name} = ${value}`);
  }
  removeSection(section: string, sub?: string): void { const [s, e] = this.find(section, sub); if (s >= 0) this.lines.splice(s, e - s); }
  /** Subsection names of a section ("remote" → ["origin", "upstream"]). */
  subsections(section: string): string[] {
    const out: string[] = [], re = new RegExp(`^\\s*\\[${section}\\s+"(.*)"\\]\\s*$`, "i");
    for (const l of this.lines) { const m = re.exec(l); if (m) out.push(m[1]!); }
    return out;
  }
  toString(): string { const s = this.lines.join("\n"); return s.endsWith("\n") ? s : s + "\n"; }
}
