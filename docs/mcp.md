# March for AI agents: `march mcp`

`march mcp` is a local [Model Context Protocol](https://modelcontextprotocol.io) server. A coding agent (any MCP
client: the setup for the common ones is below) starts it as a child process and talks to it over stdio. It answers from March's own pages and commands: the rules, every component's page, the API reference,
the recipes, the icon packs, the design tokens, the compiler, and `march why`, `march check` and `march fix`. So the
agent writes March the way the docs say, and checks its work the way the CLI does.

- **Local.** Nothing listens on a port. The only network reads are cdn.marchjs.com's public pages of a March version
  (cached for a day in `~/.cache/march/mcp`). No telemetry, no keys.
- **Pinned.** The pages are those of the March the server runs from; a tool's `version` argument reads another release's
  (`"0.3.98"`, `"latest"`). In a checkout of March they are made from the checkout's own sources.
- **No npm registry, no dependency.** It ships inside March (the `cli/` folder): a GitHub checkout or
  `npm i github:marchjs-com/march#<tag>`. Needs Node 22.18 or newer.

## The command

Inside a project that has March installed:

```bash
node node_modules/march/cli/march.js mcp
```

From a checkout of March, for any project (`--cwd` is the project `check` and `fix` work on; default: the folder the
agent starts the server in):

```bash
node /path/to/march/cli/march.js mcp --cwd /path/to/project
```

The same answers without an MCP client:

```bash
npx march mcp tools
npx march mcp call search_components '{"query":"date range picker"}'
npx march mcp call why '{"code":"M2003"}'
```

## Tools

| Tool | What it answers |
|---|---|
| `get_rules` | 30 rules and 20 mistakes (two pages); with a `topic` ("routing", "forms", "motion"…), those sections of the guide and the guides |
| `search_components` | components and other exports for a need ("toast", "sortable table", "page transition"): name, import, status, summary |
| `get_component` | one component's page (import, parts, props, examples, accessibility), or any export's signature and docs |
| `get_recipe` | a common task done the March way, with its code and the test that checks it |
| `get_page` | any page of the docs for agents by path: `llms.txt` (the index), `errors.md`, `guides/forms.md`, `api/router.md` |
| `find_icon` | icon names in March's set and the bundled packs, with the exact `icon="lucide:heart"` value and the import |
| `get_tokens` | design tokens (color, space, radius, type, motion, shadow, layer, size), color prop values, themes |
| `compile` | March's compiler on one module: the output, or the error with its code, line, column, fix and a code frame |
| `why` | what an error code (`M2003`, or a whole error message) means, why, the fix, bad and good code (`march why --json`) |
| `check` | the project's build, types, lint, a11y and CSP (size when asked) as coded diagnostics (`march check --json`) |
| `fix` | applies the fixes `check` marks fixable, or shows them with `dry_run` (`march fix --json`; undoable in a `march session`) |

The pages are the ones every release publishes at `cdn.marchjs.com/<version>/ai/` (llms.txt lists them), so an agent
without MCP can read the same text.

## Setup per agent

Use your project's path; on Windows write `/` or `\\` in JSON. Restart the agent after adding it.

### Claude Code

```bash
claude mcp add march -- node node_modules/march/cli/march.js mcp
```

Or checked into the project as `.mcp.json`:

```json
{ "mcpServers": { "march": { "command": "node", "args": ["node_modules/march/cli/march.js", "mcp"] } } }
```

### Cursor

`.cursor/mcp.json` in the project (or `~/.cursor/mcp.json` for every project):

```json
{ "mcpServers": { "march": { "command": "node", "args": ["node_modules/march/cli/march.js", "mcp"] } } }
```

### Codex

`codex mcp add march -- node node_modules/march/cli/march.js mcp`, or in `~/.codex/config.toml`:

```toml
[mcp_servers.march]
command = "node"
args = ["/path/to/project/node_modules/march/cli/march.js", "mcp", "--cwd", "/path/to/project"]
```

### VS Code (Copilot agent mode)

`.vscode/mcp.json`:

```json
{ "servers": { "march": { "type": "stdio", "command": "node", "args": ["${workspaceFolder}/node_modules/march/cli/march.js", "mcp", "--cwd", "${workspaceFolder}"] } } }
```

### Gemini CLI

`.gemini/settings.json`:

```json
{ "mcpServers": { "march": { "command": "node", "args": ["node_modules/march/cli/march.js", "mcp"] } } }
```

### Windsurf

`~/.codeium/windsurf/mcp_config.json`:

```json
{ "mcpServers": { "march": { "command": "node", "args": ["/path/to/project/node_modules/march/cli/march.js", "mcp", "--cwd", "/path/to/project"] } } }
```

### Zed

`settings.json`:

```json
{ "context_servers": { "march": { "command": { "path": "node", "args": ["/path/to/project/node_modules/march/cli/march.js", "mcp", "--cwd", "/path/to/project"] } } } }
```

### Any other MCP client

A stdio server: command `node`, arguments `<march>/cli/march.js mcp --cwd <project>`. It speaks the MCP protocol
versions 2024-11-05 to 2025-11-25 (tools; no resources or prompts).

## Settings

| Variable | Default | |
|---|---|---|
| `MARCH_CDN` | `https://cdn.marchjs.com` | where a version's pages are read from |
| `MARCH_MCP_CACHE` | `~/.cache/march/mcp` | the cache folder (a day; offline, the cached copy) |

## How it is built

`cli/mcp/server.js` is the protocol (JSON-RPC 2.0 over stdio, one message per line, no dependency; stdout carries only
protocol messages). `cli/mcp/tools.js` holds the tools and `cli/mcp/data.js` says where each answer comes from: the
pages `tools/ai-docs.mjs` makes (in a checkout) or the CDN publishes, the icon packs and tokens under `src/`, and the
functions behind `march why`, `march check` and `march fix`. `test/mcp.test.js` runs the protocol over stdio and
every tool.
