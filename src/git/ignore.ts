// march/git — .gitignore rules (the patterns git uses: `*`, `?`, `**`, `[a-z]`, leading `/` anchors, trailing `/` for
// folders only, `!` re-includes, `#` comments). One matcher per .gitignore file; nested files apply below their folder.
interface Rule { re: RegExp; negate: boolean; dirOnly: boolean }

function toRegExp(p: string): RegExp {
  const anchored = p.startsWith("/") || p.slice(0, -1).includes("/");
  if (p.startsWith("/")) p = p.slice(1);
  let r = "";
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === "*") {
      if (p[i + 1] === "*") {
        const slashAfter = p[i + 2] === "/";
        r += slashAfter ? "(?:.*/)?" : ".*"; i += slashAfter ? 2 : 1;
      } else r += "[^/]*";
    } else if (c === "?") r += "[^/]";
    else if (c === "[") { const j = p.indexOf("]", i + 1); if (j < 0) r += "\\["; else { r += "[" + p.slice(i + 1, j).replace(/^!/, "^").replace(/\\/g, "\\\\") + "]"; i = j; } }
    else if (c === "\\" && i + 1 < p.length) r += "\\" + p[++i];
    else r += /[.+^${}()|\]\\]/.test(c!) ? "\\" + c : c;
  }
  return new RegExp((anchored ? "^" : "^(?:.*/)?") + r + "(?:/.*)?$");
}

/** Parses a .gitignore text into a matcher: `(path, isDir) → true | false | undefined` (undefined: no rule says). */
export function gitignore(src: string): (path: string, isDir?: boolean) => boolean | undefined {
  const rules: Rule[] = [];
  for (let line of src.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    line = line.replace(/(?<!\\)\s+$/, "");
    const negate = line.startsWith("!"); if (negate) line = line.slice(1);
    const dirOnly = line.endsWith("/"); if (dirOnly) line = line.slice(0, -1);
    if (line) rules.push({ re: toRegExp(line), negate, dirOnly });
  }
  return (path, isDir = false) => {
    let res: boolean | undefined;
    for (const r of rules) {
      if (!r.re.test(path)) continue;
      // a folder-only rule matches the folder itself or anything below it (the `(?:/.*)?` tail), never a file of that name
      if (r.dirOnly && !isDir && !pathHasDirMatch(r.re, path)) continue;
      res = !r.negate;
    }
    return res;
  };
}
function pathHasDirMatch(re: RegExp, path: string): boolean {
  const parts = path.split("/");
  for (let i = 1; i < parts.length; i++) if (re.test(parts.slice(0, i).join("/"))) return true;
  return false;
}
